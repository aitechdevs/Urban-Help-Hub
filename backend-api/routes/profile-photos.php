<?php

use App\Http\Controllers\ProfilePhotoController;
use Illuminate\Support\Facades\Route;

Route::middleware('auth:sanctum')->get('/profile-photos/{userId}', ProfilePhotoController::class)->whereNumber('userId');

Route::middleware('auth:sanctum')->post('/profile-photos', [ProfilePhotoController::class, 'update']);
