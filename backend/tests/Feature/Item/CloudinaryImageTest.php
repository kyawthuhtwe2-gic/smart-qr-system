<?php

namespace Tests\Feature\Item;

use App\Models\Category;
use App\Models\Item;
use App\Models\User;
use App\Services\ImageService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Client\Request;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class CloudinaryImageTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        Storage::fake('public');
        config([
            'services.image_driver' => 'cloudinary',
            'services.cloudinary.cloud_name' => 'demo-cloud',
            'services.cloudinary.api_key' => 'test-key',
            'services.cloudinary.api_secret' => 'test-secret',
        ]);
    }

    public function test_item_image_is_uploaded_to_cloudinary_not_local_disk(): void
    {
        Http::fake(['api.cloudinary.com/*' => Http::response(['public_id' => 'x'], 200)]);
        $this->actingAs(User::factory()->create(), 'sanctum');
        $category = Category::factory()->create();

        $response = $this->post('/api/v1/items', [
            'category_id' => $category->id,
            'name' => 'Soup',
            'price' => 5,
            'image' => UploadedFile::fake()->image('soup.png', 100, 100),
        ], ['Accept' => 'application/json'])->assertCreated();

        $path = Item::first()->image_path;
        $this->assertMatchesRegularExpression('#^menu-items/[0-9a-f-]{36}$#', $path);
        $this->assertSame([], Storage::disk('public')->allFiles());
        $this->assertSame(
            "https://res.cloudinary.com/demo-cloud/image/upload/f_auto,q_auto/{$path}",
            $response->json('data.image_url'),
        );

        Http::assertSent(function (Request $request) use ($path) {
            $data = collect($request->data())->mapWithKeys(fn ($p) => [$p['name'] => $p['contents']]);

            return $request->url() === 'https://api.cloudinary.com/v1_1/demo-cloud/image/upload'
                && $data['public_id'] === $path
                && $data['api_key'] === 'test-key'
                && $data['signature'] === sha1("public_id={$path}&timestamp={$data['timestamp']}test-secret");
        });
    }

    public function test_failed_cloudinary_upload_returns_error_and_creates_no_item(): void
    {
        config(['app.debug' => false]);
        Http::fake(['api.cloudinary.com/*' => Http::response(['error' => 'bad'], 500)]);
        $this->actingAs(User::factory()->create(), 'sanctum');
        $category = Category::factory()->create();

        $this->post('/api/v1/items', [
            'category_id' => $category->id,
            'name' => 'Soup',
            'price' => 5,
            'image' => UploadedFile::fake()->image('soup.png', 100, 100),
        ], ['Accept' => 'application/json'])->assertStatus(500)->assertJsonPath('message', 'Server error');

        $this->assertSame(0, Item::count());
    }

    public function test_delete_only_touches_paths_inside_the_allowed_directory(): void
    {
        Http::fake();
        $service = app(ImageService::class);

        $service->delete('other/abc', 'menu-items');
        $service->delete('menu-items/../x', 'menu-items');
        Http::assertNothingSent();

        $service->delete('menu-items/abc', 'menu-items');
        Http::assertSent(fn (Request $r) => str_ends_with($r->url(), '/image/destroy'));
    }

    public function test_delete_failure_on_cloudinary_does_not_throw(): void
    {
        Http::fake(['api.cloudinary.com/*' => Http::response('', 500)]);

        app(ImageService::class)->delete('menu-items/abc', 'menu-items');

        $this->assertTrue(true);
    }

    public function test_local_driver_is_default_and_unchanged(): void
    {
        config(['services.image_driver' => 'public']);

        $this->assertFalse(app(ImageService::class)->usesCloudinary());
        $this->assertNull(app(ImageService::class)->url(null));
    }
}
