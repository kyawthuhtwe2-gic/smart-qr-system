<?php

namespace App\Services;

use App\Models\Management;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Throwable;

class ManagementSettingsService
{
    public const LOGO_DIR = 'Management';

    public function __construct(private readonly ImageService $images) {}

    public function current(): ?Management
    {
        return Management::current();
    }

    /**
     * Update (or, on a fresh install, create) the single Management record.
     * The old logo file is removed only after the database change commits.
     *
     * @param  array<string, mixed>  $data
     */
    public function update(array $data, ?UploadedFile $logo = null, bool $removeLogo = false): Management
    {
        $Management = Management::current();
        $oldPath = $Management?->logo;
        $newPath = $logo ? $this->images->store($logo, self::LOGO_DIR) : null;

        try {
            $Management = DB::transaction(function () use ($Management, $data, $newPath, $removeLogo) {
                if ($newPath) {
                    $data['logo'] = $newPath;
                } elseif ($removeLogo) {
                    $data['logo'] = null;
                }

                if ($Management) {
                    $Management->update($data);

                    return $Management;
                }

                return Management::create($data);
            });
        } catch (Throwable $e) {
            $this->images->delete($newPath, self::LOGO_DIR);

            throw $e;
        }

        if ($oldPath && $oldPath !== $Management->logo) {
            $this->images->delete($oldPath, self::LOGO_DIR);
        }

        return $Management;
    }
}
