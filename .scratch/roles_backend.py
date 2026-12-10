import os

os.chdir(r"c:\Users\W24055-User\Desktop\smart-qr-system\backend")


def rd(p):
    return open(p, encoding="utf-8").read().replace("\r\n", "\n")


def wr(p, s):
    open(p, "w", encoding="utf-8", newline="").write(s)


def edit(p, pairs):
    s = rd(p)
    for a, b in pairs:
        assert a in s, (p, a[:90])
        s = s.replace(a, b, 1)
    wr(p, s)


# ---------------------------------------------------------------- User model
p = "app/Models/User.php"
s = rd(p)
i = s.index("    public const ROLE_ADMIN = 'admin';")
j = s.index("    /**\n     * @return HasMany<Refund, $this>")
s = s[:i] + """    public const ROLE_ADMIN = 'admin';

    /** Runs the shop floor: all Gold features plus sales, warehouse and expenses. */
    public const ROLE_MANAGER = 'manager';

    /** Point of sale only, and sees only their own sales. */
    public const ROLE_STAFF = 'staff';

    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'password' => 'hashed',
        ];
    }

    public function isAdmin(): bool
    {
        return $this->role === self::ROLE_ADMIN;
    }

    public function isManager(): bool
    {
        return $this->role === self::ROLE_MANAGER;
    }

    public function isStaff(): bool
    {
        return $this->role === self::ROLE_STAFF;
    }

    /** A manager or staff account (as opposed to the shop admin). */
    public function isEmployee(): bool
    {
        return $this->isManager() || $this->isStaff();
    }

    private function hasActiveEmployee(): bool
    {
        return $this->isEmployee() && (bool) $this->employee?->is_active;
    }

    /** Admins, plus employees whose account has not been deactivated. */
    public function canLogin(): bool
    {
        return $this->isAdmin() || $this->hasActiveEmployee();
    }

    /** Admins and active managers: the Gold features (dashboard, menu, items, QR codes, settings). */
    public function canManageShop(): bool
    {
        return $this->isAdmin() || ($this->isManager() && $this->hasActiveEmployee());
    }

    /** Whether this account's role includes the feature (the package is checked separately). */
    public function canUse(string $feature): bool
    {
        if ($this->isAdmin()) {
            return true;
        }

        return $this->hasActiveEmployee() && PackageFeatures::roleAllows((string) $this->role, $feature);
    }

    /**
     * @return HasOne<Employee, $this>
     */
    public function employee(): HasOne
    {
        return $this->hasOne(Employee::class);
    }

""" + s[j:]
s = s.replace("use Illuminate\\Database\\Eloquent\\Attributes\\Fillable;", "use App\\Support\\PackageFeatures;\nuse Illuminate\\Database\\Eloquent\\Attributes\\Fillable;", 1)
wr(p, s)

# ------------------------------------------------------------ PackageFeatures
edit("app/Support/PackageFeatures.php", [
    ("        'warehouse' => Shop::PACKAGE_DOUBLE_GOLD,\n",
     "        'warehouse' => Shop::PACKAGE_DOUBLE_GOLD,\n        'expenses' => Shop::PACKAGE_DOUBLE_GOLD,\n"),
    ("    /** Features a signed-in employee may use. Everything else needs an admin. */\n    public const EMPLOYEE_FEATURES = ['sales', 'invoices'];\n",
     "    /**\n     * Features an employee role may use on top of what its package gives the shop.\n"
     "     * Admins may use everything. Managers also get every Gold feature (see roleAllows).\n     */\n"
     "    private const ROLE_FEATURES = [\n"
     "        'manager' => ['sales', 'invoices', 'warehouse', 'suppliers', 'expenses'],\n"
     "        'staff' => ['sales', 'invoices'],\n    ];\n"),
    ("    /**\n     * Feature keys included in a package.",
     "    public static function roleAllows(string $role, string $feature): bool\n    {\n"
     "        if ($role === 'admin') {\n            return true;\n        }\n\n"
     "        if ($role === 'manager' && (self::FEATURE_PACKAGES[$feature] ?? null) === Shop::PACKAGE_GOLD) {\n            return true;\n        }\n\n"
     "        return in_array($feature, self::ROLE_FEATURES[$role] ?? [], true);\n    }\n\n"
     "    /**\n     * Feature keys included in a package."),
])

# ----------------------------------------------------------------- Middleware
edit("app/Http/Middleware/EnsurePackageFeature.php", [
    ("        $user = $request->user();\n        $permitted = in_array($feature, PackageFeatures::EMPLOYEE_FEATURES, true) ? $user?->isStaff() : $user?->isAdmin();\n\n        if (! $permitted || ! $shop",
     "        if (! $request->user()?->canUse($feature) || ! $shop"),
])
os.remove("app/Http/Middleware/EnsureStaff.php")
edit("bootstrap/app.php", [
    ("use App\\Http\\Middleware\\EnsureStaff;\n", ""),
    ("            'staff' => EnsureStaff::class,\n", ""),
])

# ----------------------------------------------------------------------- Auth
edit("app/Services/AuthService.php", [
    ("        if (! $user || ! $valid || ! $user->isStaff()) {\n            return null;\n        }\n",
     "        if (! $user || ! $valid || ! $user->canLogin()) {\n            return null;\n        }\n\n"
     "        // Manager and staff accounts are a Double Gold feature.\n"
     "        if (! $user->isAdmin() && CurrentShop::packageKey() !== Shop::PACKAGE_DOUBLE_GOLD) {\n            return null;\n        }\n"),
    ("use App\\Models\\User;\n", "use App\\Models\\Shop;\nuse App\\Models\\User;\nuse App\\Support\\CurrentShop;\n"),
])

# ------------------------------------------------------------------- Policies
for name in ["Category", "Item", "Shop", "ShopTable"]:
    p = f"app/Policies/{name}Policy.php"
    s = rd(p)
    s = s.replace("$user->isAdmin() || $user->isStaff()", "$user->canLogin()")
    s = s.replace("$user->isAdmin()", "$user->canManageShop()")
    wr(p, s)
p = "app/Policies/SupplierPolicy.php"
s = rd(p).replace("$user->isAdmin()", "$user->canUse('suppliers')")
wr(p, s)

edit("app/Http/Controllers/Api/V1/DashboardController.php", [
    ("abort_unless($request->user()->isAdmin(), 403);", "abort_unless($request->user()->canManageShop(), 403);"),
])

# ---------------------------------------------------------------------- Routes
edit("routes/api.php", [
    ("Route::prefix('sales')->middleware(['staff', 'package.feature:sales'])", "Route::prefix('sales')->middleware(['package.feature:sales'])"),
    ("Route::middleware(['staff', 'package.feature:invoices'])", "Route::middleware(['package.feature:invoices'])"),
    ("Route::middleware(['admin', 'package.feature:suppliers'])", "Route::middleware(['package.feature:suppliers'])"),
    ("            Route::get('expenses/categories', [ExpenseController::class, 'categories']);\n            Route::apiResource('expenses', ExpenseController::class)->except('show');\n", ""),
    ("        Route::prefix('warehouse')->middleware(['admin', 'package.feature:warehouse'])->group(function () {",
     "        Route::prefix('warehouse')->middleware(['package.feature:expenses'])->group(function () {\n"
     "            Route::get('expenses/categories', [ExpenseController::class, 'categories']);\n"
     "            Route::apiResource('expenses', ExpenseController::class)->except('show');\n        });\n\n"
     "        Route::prefix('warehouse')->middleware(['package.feature:warehouse'])->group(function () {"),
])

# --------------------------------------------------- Scope: staff see own sales
edit("app/Services/SalesService.php", [
    ("        if ($viewer?->isEmployee()) {\n            $query->where('employee_id', $viewer->employee?->id);",
     "        if ($viewer?->isStaff()) {\n            $query->where('employee_id', $viewer->employee?->id);"),
    ("->when($viewer?->isEmployee(), fn ($query) => $query->where('employee_id'",
     "->when($viewer?->isStaff(), fn ($query) => $query->where('employee_id'"),
])
s = rd("app/Services/InvoiceService.php")
assert s.count("$viewer?->isEmployee()") == 2
wr("app/Services/InvoiceService.php", s.replace("$viewer?->isEmployee()", "$viewer?->isStaff()"))

# --------------------------------------------------------------- Employee layer
edit("app/Models/Employee.php", [
    ("#[Fillable(['name', 'phone', 'notes', 'is_active'])]", "#[Fillable(['name', 'type', 'phone', 'notes', 'is_active'])]"),
])
edit("app/Http/Resources/EmployeeResource.php", [
    ("            'name' => $this->name,\n", "            'name' => $this->name,\n            'type' => $this->type,\n"),
])
edit("app/Http/Requests/Employee/StoreEmployeeRequest.php", [
    ("            'phone' => ['nullable', 'string', 'max:50'],",
     "            'type' => ['required', Rule::in([User::ROLE_MANAGER, User::ROLE_STAFF])],\n            'phone' => ['nullable', 'string', 'max:50'],"),
    ("use App\\Models\\Employee;\n", "use App\\Models\\Employee;\nuse App\\Models\\User;\n"),
])
edit("app/Http/Requests/Employee/IndexEmployeeRequest.php", [
    ("            'is_active' => ['nullable', 'boolean'],", "            'type' => ['nullable', 'in:manager,staff'],\n            'is_active' => ['nullable', 'boolean'],"),
])

s = rd("app/Services/EmployeeService.php")
s = s.replace("Arr::only($data, ['name', 'phone', 'notes', 'is_active'])", "Arr::only($data, ['name', 'type', 'phone', 'notes', 'is_active'])")
assert s.count("'name', 'type', 'phone'") == 2
a = "        if (array_key_exists('is_active', $filters) && $filters['is_active'] !== null) {"
assert a in s
s = s.replace(a, "        if (filled($filters['type'] ?? null)) {\n            $query->where('type', $filters['type']);\n        }\n\n" + a, 1)
a = "                $user->name = $employee->name;\n"
assert a in s
s = s.replace(a, a + "                $roleChanged = $user->role !== $employee->type;\n                $user->role = $employee->type;\n", 1)
a = "                if (! $employee->is_active || filled($data['password'] ?? null)) {"
assert a in s
s = s.replace(a, "                if (! $employee->is_active || $roleChanged || filled($data['password'] ?? null)) {", 1)
s = s.replace("                // A deactivated employee, or one whose password changed, is signed out everywhere.",
              "                // A deactivated employee, or one whose role or password changed, is signed out everywhere.")
s = s.replace("'role' => User::ROLE_EMPLOYEE,", "'role' => $employee->type,")
wr("app/Services/EmployeeService.php", s)

edit("database/factories/EmployeeFactory.php", [
    ("            'name' => fake()->unique()->name(),\n", "            'name' => fake()->unique()->name(),\n            'type' => User::ROLE_STAFF,\n"),
    ("    /** A employee that can sign in. */\n    public function withLogin(): static\n    {\n        return $this->state(fn (): array => [\n            'user_id' => User::factory()->state(['role' => User::ROLE_EMPLOYEE]),\n        ]);\n    }",
     "    /** An employee that can sign in. Their login takes the employee's type as its role. */\n"
     "    public function withLogin(string $type = User::ROLE_STAFF): static\n    {\n"
     "        return $this->state(fn (): array => [\n            'type' => $type,\n            'user_id' => User::factory()->state(['role' => $type]),\n        ]);\n    }\n\n"
     "    public function manager(): static\n    {\n        return $this->withLogin(User::ROLE_MANAGER);\n    }"),
])

# --------------------------------------------------------------------- Migration
with open("database/migrations/2026_12_10_150000_rename_waiters_to_employees.php", "w", encoding="utf-8", newline="") as f:
    f.write("""<?php

use Illuminate\\Database\\Migrations\\Migration;
use Illuminate\\Database\\Schema\\Blueprint;
use Illuminate\\Support\\Facades\\DB;
use Illuminate\\Support\\Facades\\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::rename('waiters', 'employees');

        Schema::table('sales', function (Blueprint $table) {
            $table->renameColumn('waiter_id', 'employee_id');
            $table->renameColumn('waiter_name_snapshot', 'employee_name_snapshot');
        });

        Schema::table('employees', function (Blueprint $table) {
            $table->string('type', 10)->default('staff')->index();
        });

        // Existing waiter logins become staff accounts.
        DB::table('users')->where('role', 'waiter')->update(['role' => 'staff']);
    }

    public function down(): void
    {
        DB::table('users')->where('role', 'staff')->update(['role' => 'waiter']);

        Schema::table('employees', function (Blueprint $table) {
            $table->dropColumn('type');
        });

        Schema::table('sales', function (Blueprint $table) {
            $table->renameColumn('employee_id', 'waiter_id');
            $table->renameColumn('employee_name_snapshot', 'waiter_name_snapshot');
        });

        Schema::rename('employees', 'waiters');
    }
};
""")

# grammar left over from the mechanical rename
for dirpath, _d, files in os.walk("app"):
    for name in files:
        p = os.path.join(dirpath, name)
        s = rd(p)
        t = s.replace(" a employee", " an employee").replace("A employee", "An employee")
        if t != s:
            wr(p, t)
print("ok")
