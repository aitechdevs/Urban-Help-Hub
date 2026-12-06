<?php

namespace App\Support;

use App\Models\User;
use App\Services\SingleDocumentPolicy;
use Illuminate\Support\Facades\DB;

final class MarketplaceEligibility
{
    public static function customer(User $user): array
    {
        return self::result(self::profileRequirements($user));
    }

    public static function helper(User $user, ?int $categoryId = null): array
    {
        $missing = self::profileRequirements($user);
        $verified = DB::table('profiles')->where('user_id', $user->id)->value('verification_status') === 'verified';
        if (! SingleDocumentPolicy::readiness($user->id)['ready']) {
            $missing[] = 'An approved, current government photo ID';
        } elseif (! $verified) {
            $missing[] = 'Final Helper verification by an administrator';
        }
        if (! DB::table('helper_services')->where('user_id', $user->id)
            ->where('approval_status', 'approved')->where('is_active', true)
            ->when($categoryId !== null, fn ($query) => $query->where('service_category_id', $categoryId))
            ->exists()) {
            $missing[] = $categoryId === null ? 'An active approved service' : 'Approval for this task’s service';
        }

        return self::result($missing);
    }

    private static function profileRequirements(User $user): array
    {
        $profile = DB::table('profiles')->where('user_id', $user->id)->first();
        $missing = [];
        if ($user->status !== 'active') {
            $missing[] = 'An active account';
        }
        if (! self::isProfilePhoto($profile->profile_photo ?? null)) {
            $missing[] = 'A profile photo';
        }
        if (blank($profile->city ?? null) || blank($profile->province ?? null)
            || blank($profile->country ?? null) || blank($profile->postal_code ?? null)) {
            $missing[] = $user->role === 'helper' ? 'Your service area and postal code' : 'Your approved profile location and postal code';
        }

        return $missing;
    }

    public static function isProfilePhoto(mixed $path): bool
    {
        return is_string($path) && preg_match('~^profile-photos/[A-Za-z0-9]+\.(jpe?g|png|webp)$~D', $path) === 1;
    }

    private static function result(array $missing): array
    {
        return ['ready' => $missing === [], 'missing' => $missing];
    }
}
