<?php

use App\Http\Controllers\ProfilePhotoController;
use Illuminate\Support\Facades\Route;

Route::middleware('auth:sanctum')->get('/profile-photos/{userId}', ProfilePhotoController::class)->whereNumber('userId');
