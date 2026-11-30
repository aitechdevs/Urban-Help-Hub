<?php

namespace App\Console\Commands;

use DomainException;
use Illuminate\Console\Command;
use Illuminate\Database\Connection;
use Illuminate\Database\Query\Builder;
use Illuminate\Support\Facades\DB;
use PDOException;

class PrepareLaunchDatabase extends Command
{
    protected $signature = 'marketplace:prepare-launch-database
        {database : Name of the new, structure-only database on this server}
        {--apply : Copy the launch data into the new database}';

    protected $description = 'Prepare a clean marketplace database that retains administrator accounts and platform configuration';

    public function handle(): int
    {
        $source = DB::connection();
        $name = $this->argument('database');
        if (! in_array($source->getDriverName(), ['mysql', 'mariadb'], true)
            || !preg_match('/^[a-zA-Z0-9_]{1,64}$/D', $name)
            || strcasecmp($source->getDatabaseName(), $name) === 0) {
            $this->error('Provide a new MySQL or MariaDB database name that differs from the active database.');

            return self::FAILURE;
        }

        config(['database.connections.marketplace_launch' => array_replace($source->getConfig(), [
            'database' => $name, 'url' => null, 'name' => 'marketplace_launch',
        ])]);
        $target = DB::connection('marketplace_launch');

        try {
            return $this->prepare($source, $target);
        } catch (DomainException $exception) {
            $this->error($exception->getMessage());

            return self::FAILURE;
        } catch (PDOException $exception) {
            $this->error('Database operation failed (SQLSTATE '.$exception->getCode().'). Check database access and the structure-only import.');

            return self::FAILURE;
        } finally {
            DB::purge('marketplace_launch');
        }
    }

    private function prepare(Connection $source, Connection $target): int
    {
        $tables = $source->getSchemaBuilder()->getTableListing($source->getDatabaseName(), false);
        $targetTables = $target->getSchemaBuilder()->getTableListing($target->getDatabaseName(), false);

        if (array_diff($tables, $targetTables) || array_diff($targetTables, $tables)) {
            throw new DomainException('The new database must contain the same table structure as the active database.');
        }

        $populated = array_filter($tables, fn (string $table) => $target->table($table)->exists());
        if ($populated) {
            throw new DomainException('The new database must contain structure only. Tables with existing rows: '.implode(', ', $populated).'.');
        }

        foreach (['payments', 'payouts'] as $table) {
            if ($source->table($table)->where('paypal_mode', 'live')->exists()) {
                throw new DomainException("Live records exist in {$table}. Review those records before moving the site to a fresh database.");
            }
        }

        $admins = $source->table('users')->whereIn('role', ['admin', 'super_admin']);
        if (! (clone $admins)->where('role', 'super_admin')->where('status', 'active')->exists()) {
            throw new DomainException('An active Super Admin is required in the source database.');
        }

        $adminIds = (clone $admins)->pluck('id')->all();
        $copy = [
            'migrations' => $source->table('migrations'),
            'service_categories' => $source->table('service_categories'),
            'platform_settings' => $source->table('platform_settings'),
            'users' => $admins,
            'profiles' => $source->table('profiles')->whereIn('user_id', $adminIds),
            'account_email_confirmations' => $source->table('account_email_confirmations')->whereIn('user_id', $adminIds),
            'approval_email_outbox' => $source->table('approval_email_outbox')->whereIn('user_id', $adminIds)
                ->where('event_type', 'account_email_confirmation')->whereIn('status', ['pending', 'retry', 'failed']),
        ];

        if (in_array('admin_permission_grants', $tables, true)) {
            $copy['admin_permission_grants'] = $this->permissionGrants($source, $adminIds);
        }

        $expected = [];
        foreach ($copy as $table => $rows) {
            $expected[$table] = (clone $rows)->count();
        }
        $this->info("Source: {$source->getDatabaseName()}");
        $this->info("New database: {$target->getDatabaseName()}");
        $this->table(['Table', 'Rows to copy'], array_map(
            fn (string $table, int $count) => [$table, $count], array_keys($expected), array_values($expected),
        ));
        $this->line('The new database starts with zero marketplace tasks, messages, notifications, payments and payouts.');

        if (! $this->option('apply')) {
            $this->info('Preview complete. Re-run with --apply to populate the new database.');

            return self::SUCCESS;
        }

        if (! $this->confirm("Copy these rows to {$target->getDatabaseName()}?")) {
            $this->info('No rows were copied.');

            return self::FAILURE;
        }

        $target->transaction(function () use ($copy, $target, $expected): void {
            foreach ($copy as $table => $rows) {
                foreach ($rows->cursor() as $row) {
                    $target->table($table)->insert((array) $row);
                }
                if ($target->table($table)->count() !== $expected[$table]) {
                    throw new DomainException("The row count changed in {$table} during the copy. Retry with the site in maintenance mode.");
                }
            }
        });

        $this->info('Launch database prepared. The site still uses the source database.');

        return self::SUCCESS;
    }

    private function permissionGrants(Connection $source, array $adminIds): Builder
    {
        $table = 'admin_permission_grants';
        $rows = $source->table($table);

        $userColumns = [];
        foreach ($source->getSchemaBuilder()->getForeignKeys($table) as $key) {
            if ($key['foreign_table'] === 'users') {
                $userColumns = array_merge($userColumns, $key['columns']);
            }
        }

        if (! $userColumns) {
            $userColumns = array_intersect(
                ['admin_id', 'administrator_id', 'user_id', 'granted_by', 'granted_by_user_id', 'created_by'],
                $source->getSchemaBuilder()->getColumnListing($table),
            );
        }

        if (! $userColumns && $rows->exists()) {
            throw new DomainException('The existing admin permission table has a custom schema. Review it before copying administrator permissions.');
        }

        foreach ($userColumns as $column) {
            $rows->where(fn (Builder $query) => $query->whereIn($column, $adminIds)->orWhereNull($column));
        }

        return $rows;
    }
}
