<?php

namespace App\Http\Controllers;

use App\Support\MarketplaceEligibility;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Symfony\Component\HttpFoundation\StreamedResponse;

class ProfilePhotoController extends Controller
{
    public static function validationRules(): array
    {
        return ['required', 'image', 'mimes:jpg,jpeg,png,webp', 'max:2048', 'dimensions:max_width=4096,max_height=4096'];
    }

    public function update(Request $request): JsonResponse
    {
        $user = $request->user();
        abort_unless(in_array($user->role, ['customer', 'helper'], true) && $user->status === 'active', 403);
        $photo = $request->validate(['profile_photo' => self::validationRules()])['profile_photo'];
        $disk = Storage::disk('local');
        $path = $disk->putFile('profile-photos', $photo);
        abort_unless($path, 503, 'Could not save your profile photo. Try again.');

        try {
            $previous = DB::transaction(function () use ($user, $path) {
                DB::table('users')->where('id', $user->id)->lockForUpdate()->first();
                $profile = DB::table('profiles')->where('user_id', $user->id);
                $existing = $profile->first(['profile_photo']);
                $values = ['profile_photo' => $path, 'updated_at' => now()];
                if ($existing) {
                    $profile->update($values);
                } else {
                    DB::table('profiles')->insert($values + ['user_id' => $user->id, 'created_at' => now()]);
                }

                return $existing->profile_photo ?? null;
            }, 3);
        } catch (\Throwable $exception) {
            $disk->delete($path);
            throw $exception;
        }

        if (MarketplaceEligibility::isProfilePhoto($previous)) {
            $disk->delete($previous);
        }

        return response()->json(['success' => true, 'message' => 'Profile photo saved.', 'role' => $user->role]);
    }

    public function __invoke(Request $request, int $userId): StreamedResponse
    {
        $viewer = $request->user();
        if ((int) $viewer->id !== $userId) {
            $matches = DB::table('task_assignments')
                ->join('tasks', 'tasks.id', '=', 'task_assignments.task_id');
            $booked = ['confirmed', 'in_progress', 'awaiting_completion', 'completed'];
            $canView = match ($viewer->role) {
                'customer' => $matches->where('tasks.customer_id', $viewer->id)
                    ->where('task_assignments.helper_id', $userId)
                    ->whereIn('task_assignments.status', ['accepted', ...$booked])->exists(),
                'helper' => $matches->where('task_assignments.helper_id', $viewer->id)
                    ->where('tasks.customer_id', $userId)
                    ->whereIn('task_assignments.status', $booked)->exists(),
                default => false,
            };
            abort_unless($canView, 404);
        }

        $path = DB::table('profiles')->where('user_id', $userId)->value('profile_photo');
        abort_unless(MarketplaceEligibility::isProfilePhoto($path), 404);
        $disk = Storage::disk('local');
        abort_unless($disk->exists($path), 404);

        return $disk->response($path, null, [
            'Cache-Control' => 'private, no-store',
            'X-Content-Type-Options' => 'nosniff',
        ]);
    }
}
