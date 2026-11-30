<?php

namespace App\Http\Requests\Settings;

use App\Services\MenuThemeService;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateMenuThemeRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return [
            'design' => ['required', Rule::in(MenuThemeService::DESIGNS)],
            'primary_color' => ['required', 'string', 'regex:/^#[0-9a-fA-F]{6}$/'],
            'background_color' => ['required', 'string', 'regex:/^#[0-9a-fA-F]{6}$/'],
            'font' => ['required', Rule::in(MenuThemeService::FONTS)],
            'card_style' => ['required', Rule::in(MenuThemeService::CARD_STYLES)],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'primary_color.regex' => 'Primary color must be a hex color such as #4f46e5.',
            'background_color.regex' => 'Background color must be a hex color such as #f8fafc.',
        ];
    }
}
