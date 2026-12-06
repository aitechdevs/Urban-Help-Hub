<?php

namespace App\Http\Controllers;

use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Symfony\Component\HttpFoundation\StreamedResponse;

class ProfilePhotoController extends Controller
{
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
        abort_unless(is_string($path) && preg_match('~^profile-photos/[A-Za-z0-9]+\.(jpe?g|png|webp)$~D', $path), 404);
        $disk = Storage::disk('local');
        abort_unless($disk->exists($path), 404);

        return $disk->response($path, null, [
            'Cache-Control' => 'private, no-store',
            'X-Content-Type-Options' => 'nosniff',
        ]);
    }
}
