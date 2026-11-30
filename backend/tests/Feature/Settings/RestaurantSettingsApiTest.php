<?php

namespace Tests\Feature\Settings;

use App\Models\Category;
use App\Models\MenuItem;
use App\Models\Management;
use App\Models\ManagementTable;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class ManagementSettingsApiTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        Storage::fake('public');
    }

    private function actingAsAdmin(): void
    {
        Sanctum::actingAs(User::factory()->create());
    }

    /**
     * @return array<string, mixed>
     */
    private function payload(array $overrides = []): array
    {
        return array_merge([
            'name' => 'Golden Spoon',
            'description' => 'Fine food',
            'address' => '1 Main St',
            'phone' => '+1 (555) 010-0100',
            'currency' => 'USD',
        ], $overrides);
    }

    private function multipartPut(array $data)
    {
        return $this->post('/api/v1/settings/Management', $data + ['_method' => 'PUT'], ['Accept' => 'application/json']);
    }

    public function test_guest_and_non_admin_are_rejected(): void
    {
        Management::factory()->create(['name' => 'Original']);

        $this->getJson('/api/v1/settings/Management')->assertStatus(401);
        $this->putJson('/api/v1/settings/Management', $this->payload())->assertStatus(401);

        $user = User::factory()->create();
        $user->forceFill(['role' => 'guest'])->save();
        Sanctum::actingAs($user);

        $this->getJson('/api/v1/settings/Management')->assertStatus(403);
        $this->putJson('/api/v1/settings/Management', $this->payload())->assertStatus(403);
        $this->assertSame('Original', Management::first()->name);
    }

    public function test_show_returns_current_Management(): void
    {
        $this->actingAsAdmin();
        Management::factory()->create(['name' => 'Golden Spoon', 'currency' => 'EUR']);

        $this->getJson('/api/v1/settings/Management')->assertOk()
            ->assertJsonPath('data.Management.name', 'Golden Spoon')
            ->assertJsonPath('data.Management.currency', 'EUR')
            ->assertJsonPath('data.Management.logo_url', null);
    }

    public function test_show_returns_null_when_no_Management_exists(): void
    {
        $this->actingAsAdmin();

        $this->getJson('/api/v1/settings/Management')->assertOk()->assertJsonPath('data.Management', null);
    }

    public function test_update_changes_profile_fields(): void
    {
        $this->actingAsAdmin();
        Management::factory()->create();

        $this->putJson('/api/v1/settings/Management', $this->payload(['name' => 'Renamed', 'currency' => 'mmk']))->assertOk()
            ->assertJsonPath('data.Management.name', 'Renamed')
            ->assertJsonPath('data.Management.currency', 'MMK');

        $this->assertSame(1, Management::count());
        $this->assertSame('1 Main St', Management::first()->address);
    }

    public function test_update_creates_the_Management_on_a_fresh_install_but_never_a_second(): void
    {
        $this->actingAsAdmin();

        $this->putJson('/api/v1/settings/Management', $this->payload())->assertOk();
        $this->putJson('/api/v1/settings/Management', $this->payload(['name' => 'Second Save']))->assertOk();

        $this->assertSame(1, Management::count());
        $this->assertSame('Second Save', Management::first()->name);
    }

    public function test_validation(): void
    {
        $this->actingAsAdmin();
        Management::factory()->create();

        $this->putJson('/api/v1/settings/Management', [])->assertStatus(422)->assertJsonValidationErrors(['name', 'currency'], 'errors');
        $this->putJson('/api/v1/settings/Management', $this->payload(['currency' => 'DOLLARS']))->assertStatus(422)->assertJsonValidationErrors(['currency'], 'errors');
        $this->putJson('/api/v1/settings/Management', $this->payload(['currency' => '$']))->assertStatus(422);
        $this->putJson('/api/v1/settings/Management', $this->payload(['phone' => 'call <script>']))->assertStatus(422)->assertJsonValidationErrors(['phone'], 'errors');
        $this->putJson('/api/v1/settings/Management', $this->payload(['name' => str_repeat('x', 256)]))->assertStatus(422);
    }

    public function test_logo_upload_stores_safe_file_and_returns_url(): void
    {
        $this->actingAsAdmin();
        Management::factory()->create();

        $response = $this->multipartPut($this->payload(['logo' => UploadedFile::fake()->image('../../evil.png', 300, 300)]))->assertOk();

        $path = Management::first()->logo;
        $this->assertMatchesRegularExpression('#^Management/[0-9a-f-]{36}\.png$#', $path);
        Storage::disk('public')->assertExists($path);
        $this->assertStringContainsString($path, $response->json('data.Management.logo_url'));
    }

    public function test_invalid_logo_files_are_rejected(): void
    {
        $this->actingAsAdmin();
        Management::factory()->create();

        $path = tempnam(sys_get_temp_dir(), 'logo');
        file_put_contents($path, '<?php echo 1;');
        $php = new UploadedFile($path, 'logo.png', null, null, true);

        $this->multipartPut($this->payload(['logo' => $php]))->assertStatus(422)->assertJsonValidationErrors(['logo'], 'errors');
        $this->multipartPut($this->payload(['logo' => UploadedFile::fake()->image('big.png')->size(3000)]))->assertStatus(422);

        $this->assertSame([], Storage::disk('public')->allFiles());
        $this->assertNull(Management::first()->logo);
    }

    public function test_logo_replacement_and_removal_delete_old_files(): void
    {
        $this->actingAsAdmin();
        Management::factory()->create();

        $this->multipartPut($this->payload(['logo' => UploadedFile::fake()->image('a.jpg')]))->assertOk();
        $first = Management::first()->logo;

        $this->multipartPut($this->payload(['logo' => UploadedFile::fake()->image('b.png')]))->assertOk();
        $second = Management::first()->logo;
        $this->assertNotSame($first, $second);
        Storage::disk('public')->assertMissing($first);
        Storage::disk('public')->assertExists($second);

        $this->putJson('/api/v1/settings/Management', $this->payload(['remove_logo' => true]))->assertOk()
            ->assertJsonPath('data.Management.logo_url', null);
        $this->assertNull(Management::first()->logo);
        Storage::disk('public')->assertMissing($second);
    }

    public function test_saving_without_a_logo_keeps_the_existing_one(): void
    {
        $this->actingAsAdmin();
        Management::factory()->create();
        $this->multipartPut($this->payload(['logo' => UploadedFile::fake()->image('a.jpg')]))->assertOk();
        $path = Management::first()->logo;

        $this->putJson('/api/v1/settings/Management', $this->payload(['name' => 'Other']))->assertOk();

        $this->assertSame($path, Management::first()->logo);
        Storage::disk('public')->assertExists($path);
    }

    public function test_changes_appear_on_the_public_menu_without_new_qr(): void
    {
        $this->actingAsAdmin();
        Management::factory()->create(['name' => 'Old Name', 'currency' => 'USD']);
        $table = ManagementTable::factory()->create();
        $category = Category::factory()->create();
        MenuItem::factory()->create(['category_id' => $category->id]);

        $this->putJson('/api/v1/settings/Management', $this->payload(['name' => 'New Name', 'currency' => 'EUR']))->assertOk();

        $this->getJson('/api/v1/public/menu/'.$table->qr_token)->assertOk()
            ->assertJsonPath('data.Management.name', 'New Name')
            ->assertJsonPath('data.Management.currency', 'EUR');
    }

    public function test_deactivating_the_Management_blocks_the_public_menu(): void
    {
        $this->actingAsAdmin();
        Management::factory()->create();
        $table = ManagementTable::factory()->create();

        $this->putJson('/api/v1/settings/Management', $this->payload(['is_active' => false]))->assertOk();

        $this->getJson('/api/v1/public/menu/'.$table->qr_token)->assertStatus(404);
    }
}
