<?php

namespace App\Services;

use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use RuntimeException;

class ImageService
{
    public const DISK = 'public';

    private const CLOUDINARY_API = 'https://api.cloudinary.com/v1_1';

    private const CLOUDINARY_TIMEOUT = 20;

    /**
     * True when images live on Cloudinary (IMAGE_DRIVER=cloudinary) instead of the local disk.
     */
    public function usesCloudinary(): bool
    {
        return config('services.image_driver') === 'cloudinary';
    }

    /**
     * Store an uploaded image under a server-generated name; the client filename is never used.
     * Returns the value kept in the database: "directory/uuid[.ext]".
     * Cloudinary paths carry no extension (it is the public_id); delivery picks the format.
     */
    public function store(UploadedFile $file, string $directory): string
    {
        if ($this->usesCloudinary()) {
            return $this->uploadToCloudinary($file, $directory);
        }

        $extension = $file->guessExtension() ?: 'jpg';
        $name = Str::uuid()->toString().'.'.$extension;

        return Storage::disk(self::DISK)->putFileAs($directory, $file, $name);
    }

    /**
     * Delete a stored image. Only paths inside the allowed directory are touched.
     * A Cloudinary failure is swallowed: an orphaned remote file must not fail the request.
     */
    public function delete(?string $path, string $directory): void
    {
        if (blank($path) || ! str_starts_with($path, trim($directory, '/').'/') || str_contains($path, '..')) {
            return;
        }

        if ($this->usesCloudinary()) {
            $this->destroyOnCloudinary($path);

            return;
        }

        Storage::disk(self::DISK)->delete($path);
    }

    public function url(?string $path): ?string
    {
        if (blank($path)) {
            return null;
        }

        if ($this->usesCloudinary()) {
            // f_auto/q_auto: smallest format and quality the browser supports.
            return sprintf(
                'https://res.cloudinary.com/%s/image/upload/f_auto,q_auto/%s',
                config('services.cloudinary.cloud_name'),
                $path,
            );
        }

        return Storage::disk(self::DISK)->url($path);
    }

    /**
     * Raw bytes + mime type, or null when the file is missing. Used by the
     * authenticated logo proxy (CORS-safe canvas export in the admin SPA).
     *
     * @return array{body: string, mime: string}|null
     */
    public function read(?string $path): ?array
    {
        if (blank($path)) {
            return null;
        }

        if ($this->usesCloudinary()) {
            $response = Http::timeout(self::CLOUDINARY_TIMEOUT)->get($this->url($path));

            return $response->successful()
                ? ['body' => $response->body(), 'mime' => $response->header('Content-Type') ?: 'image/png']
                : null;
        }

        $disk = Storage::disk(self::DISK);

        return $disk->exists($path)
            ? ['body' => $disk->get($path), 'mime' => $disk->mimeType($path) ?: 'application/octet-stream']
            : null;
    }

    private function uploadToCloudinary(UploadedFile $file, string $directory): string
    {
        $publicId = trim($directory, '/').'/'.Str::uuid()->toString();
        $params = ['public_id' => $publicId, 'timestamp' => time()];

        $response = Http::timeout(self::CLOUDINARY_TIMEOUT)
            ->attach('file', $file->get(), 'upload')
            ->post($this->cloudinaryUrl('upload'), $this->signed($params));

        if (! $response->successful()) {
            throw new RuntimeException('Cloudinary upload failed with status '.$response->status());
        }

        return $publicId;
    }

    private function destroyOnCloudinary(string $publicId): void
    {
        $params = ['public_id' => $publicId, 'timestamp' => time()];

        try {
            Http::timeout(self::CLOUDINARY_TIMEOUT)
                ->asForm()
                ->post($this->cloudinaryUrl('destroy'), $this->signed($params));
        } catch (\Throwable $e) {
            report($e);
        }
    }

    /**
     * Cloudinary signature: sha1 of the sorted "k=v&k=v" params + API secret.
     * `file`, `api_key` and `resource_type` are never signed.
     *
     * @param  array<string, string|int>  $params
     * @return array<string, string|int>
     */
    private function signed(array $params): array
    {
        ksort($params);
        $toSign = urldecode(http_build_query($params));

        return $params + [
            'api_key' => config('services.cloudinary.api_key'),
            'signature' => sha1($toSign.config('services.cloudinary.api_secret')),
        ];
    }

    private function cloudinaryUrl(string $action): string
    {
        return self::CLOUDINARY_API.'/'.config('services.cloudinary.cloud_name').'/image/'.$action;
    }
}
