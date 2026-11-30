<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\Settings\UpdateManagementSettingsRequest;
use App\Http\Resources\ManagementSettingsResource;
use App\Models\Management;
use App\Services\ManagementSettingsService;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Gate;

class ManagementSettingsController extends Controller
{
    public function __construct(private readonly ManagementSettingsService $settings) {}

    public function show(): JsonResponse
    {
        Gate::authorize('view', Management::class);

        $Management = $this->settings->current();

        return ApiResponse::success([
            'Management' => $Management ? new ManagementSettingsResource($Management) : null,
        ], 'Management settings retrieved successfully');
    }

    public function update(UpdateManagementSettingsRequest $request): JsonResponse
    {
        Gate::authorize('update', Management::class);

        $Management = $this->settings->update(
            $request->attributesForModel(),
            $request->file('logo'),
            $request->boolean('remove_logo'),
        );

        return ApiResponse::success(['Management' => new ManagementSettingsResource($Management)], 'Management settings updated successfully');
    }
}
