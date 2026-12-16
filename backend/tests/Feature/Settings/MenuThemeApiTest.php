<?php

namespace Tests\Feature\Settings;

use App\Models\Setting;
use App\Models\Shop;
use App\Models\ShopTable;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class MenuThemeApiTest extends TestCase
{
    use RefreshDatabase;

    /**
     * @return array<string, string>
     */
    private function payload(array $overrides = []): array
    {
        return array_merge([
            'design' => 'showcase',
            'primary_color' => '#e11d48',
            'background_color' => '#fff7ed',
            'font' => 'serif',
            'card_style' => 'bordered',
        ], $overrides);
    }

    public function test_guest_and_non_admin_are_rejected(): void
    {
        $this->getJson('/api/v1/settings/menu-theme')->assertStatus(401);
        $this->putJson('/api/v1/settings/menu-theme', $this->payload())->assertStatus(401);

        $user = User::factory()->create();
        $user->forceFill(['role' => 'guest'])->save();
        Sanctum::actingAs($user);

        $this->getJson('/api/v1/settings/menu-theme')->assertStatus(403);
        $this->putJson('/api/v1/settings/menu-theme', $this->payload())->assertStatus(403);
    }

    public function test_defaults_are_returned_before_anything_is_saved(): void
    {
        Sanctum::actingAs(User::factory()->create());

        $this->getJson('/api/v1/settings/menu-theme')
            ->assertOk()
            ->assertJsonPath('data.theme.design', 'grid');
    }

    public function test_admin_saves_theme_and_it_persists_in_one_settings_row(): void
    {
        Sanctum::actingAs(User::factory()->create());

        $this->putJson('/api/v1/settings/menu-theme', $this->payload())->assertOk()->assertJsonPath('data.theme.design', 'showcase');
        $this->putJson('/api/v1/settings/menu-theme', $this->payload(['design' => 'list']))->assertOk();

        $this->getJson('/api/v1/settings/menu-theme')->assertJsonPath('data.theme.design', 'list');
        $this->assertSame(1, Setting::where('key', 'menu_theme')->count());
    }

    public function test_table_and_other_new_designs_are_accepted(): void
    {
        Sanctum::actingAs(User::factory()->create());

        foreach (['table', 'compact', 'editorial'] as $design) {
            $this->putJson('/api/v1/settings/menu-theme', $this->payload(['design' => $design]))
                ->assertOk()
                ->assertJsonPath('data.theme.design', $design);
        }
    }

    public function test_invalid_values_are_rejected(): void
    {
        Sanctum::actingAs(User::factory()->create());

        $this->putJson('/api/v1/settings/menu-theme', $this->payload(['design' => 'neon']))->assertStatus(422)->assertJsonValidationErrors('design');
        $this->putJson('/api/v1/settings/menu-theme', $this->payload(['primary_color' => 'red']))->assertStatus(422);
        $this->putJson('/api/v1/settings/menu-theme', $this->payload(['font' => 'comic']))->assertStatus(422);
        $this->putJson('/api/v1/settings/menu-theme', $this->payload(['card_style' => 'x']))->assertStatus(422);
    }

    public function test_customer_menu_returns_saved_theme_without_login(): void
    {
        Shop::factory()->create();
        $table = ShopTable::factory()->create();
        Setting::put('menu_theme', json_encode($this->payload()));

        $this->getJson('/api/v1/public/menu/'.$table->qr_token)
            ->assertOk()
            ->assertJsonPath('data.theme.design', 'showcase')
            ->assertJsonPath('data.theme.primary_color', '#e11d48');
    }
}
