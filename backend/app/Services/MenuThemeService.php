<?php

namespace App\Services;

use App\Models\Setting;

/**
 * Customer menu appearance, stored as one JSON value in the existing settings table.
 */
class MenuThemeService
{
    public const KEY = 'menu_theme';

    public const DESIGNS = ['grid', 'list', 'showcase'];

    public const FONTS = ['system', 'serif', 'rounded', 'mono'];

    public const CARD_STYLES = ['flat', 'bordered', 'elevated'];

    public const DEFAULTS = [
        'design' => 'grid',
        'primary_color' => '#4f46e5',
        'background_color' => '#f8fafc',
        'font' => 'system',
        'card_style' => 'elevated',
    ];

    /**
     * @return array<string, string>
     */
    public function current(): array
    {
        $stored = json_decode((string) Setting::get(self::KEY, ''), true);

        return array_merge(self::DEFAULTS, is_array($stored) ? array_intersect_key($stored, self::DEFAULTS) : []);
    }

    /**
     * @param  array<string, string>  $data
     * @return array<string, string>
     */
    public function update(array $data): array
    {
        $theme = array_merge(self::DEFAULTS, array_intersect_key($data, self::DEFAULTS));

        Setting::put(self::KEY, json_encode($theme));

        return $theme;
    }
}
