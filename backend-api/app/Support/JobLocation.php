<?php

namespace App\Support;

final class JobLocation
{
    public const CHECK_IN_RADIUS_METRES = 150;

    public const MAX_ACCURACY_METRES = 100;

    public static function rules(): array
    {
        return [
            'latitude' => ['required', 'numeric', 'between:-90,90'],
            'longitude' => ['required', 'numeric', 'between:-180,180'],
        ];
    }

    public static function distanceMetres(float $latitude, float $longitude, float $targetLatitude, float $targetLongitude): float
    {
        $latitudeDifference = deg2rad($targetLatitude - $latitude);
        $longitudeDifference = deg2rad($targetLongitude - $longitude);

        $haversine = sin($latitudeDifference / 2) ** 2
            + cos(deg2rad($latitude)) * cos(deg2rad($targetLatitude)) * sin($longitudeDifference / 2) ** 2;

        return 2 * 6371000 * asin(sqrt(min(1.0, $haversine)));
    }
}
