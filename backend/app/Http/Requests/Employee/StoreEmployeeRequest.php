<?php

namespace App\Http\Requests\Employee;

use App\Models\Employee;
use App\Support\CurrentShop;
use App\Support\PackageFeatures;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreEmployeeRequest extends FormRequest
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
        /** @var Employee|null $employee */
        $employee = $this->route('employee');
        $creating = $employee === null;
        $hasLogin = $employee?->user_id !== null;
        $passwordRequired = $creating || (filled($this->input('email')) && ! $hasLogin);

        return [
            'name' => ['required', 'string', 'max:255', Rule::unique('employees', 'name')->whereNull('deleted_at')->where('shop_id', CurrentShop::get()?->id)->ignore($employee)],
            'permissions' => ['required', 'array', 'min:1'],
            'permissions.*' => ['string', 'distinct', Rule::in(array_keys(PackageFeatures::PERMISSIONS))],
            'phone' => ['nullable', 'string', 'max:50'],
            'notes' => ['nullable', 'string', 'max:2000'],
            'is_active' => ['sometimes', 'boolean'],
            'email' => [$creating ? 'required' : 'nullable', 'email', 'max:255', Rule::unique('users', 'email')->ignore($employee?->user_id)],
            'password' => [$passwordRequired ? 'required' : 'nullable', 'string', 'min:8', 'max:255'],
        ];
    }
}
