<!doctype html>
<html lang="en">
<head>
    <meta charset="utf-8">
    <title>{{ $title }}</title>
    <style>
        body { color: #17212b; font-family: DejaVu Sans, sans-serif; font-size: 9px; }
        h1 { font-size: 18px; margin: 0 0 5px; }
        h2 { color: #526170; font-size: 13px; margin: 0 0 12px; }
        .meta { color: #526170; margin-bottom: 14px; }
        table { border-collapse: collapse; width: 100%; }
        th, td { border: 1px solid #d5dde5; padding: 5px; text-align: left; }
        th { background: #eaf0f5; }
        tr:nth-child(even) td { background: #f7f9fb; }
    </style>
</head>
<body>
    <h1>{{ $shopName }}</h1>
    <h2>{{ $title }}</h2>
    <div class="meta">
        {{ $filters['start_date'] }} to {{ $filters['end_date'] }} ({{ $filters['timezone'] }})
        &nbsp;|&nbsp; Currency: {{ $currency }}
        &nbsp;|&nbsp; Generated: {{ $generatedAt }}
    </div>
    <table>
        <thead>
            <tr>
                @foreach ($columns as $column)
                    <th>{{ $column['label'] }}</th>
                @endforeach
            </tr>
        </thead>
        <tbody>
            @forelse ($rows as $row)
                <tr>
                    @foreach ($columns as $column)
                        <td>{{ $row[$column['key']] ?? '' }}</td>
                    @endforeach
                </tr>
            @empty
                <tr><td colspan="{{ count($columns) }}">No records found for the selected period.</td></tr>
            @endforelse
        </tbody>
    </table>
    @if ($totals !== [])
        <h2 style="margin-top: 18px;">Report totals</h2>
        <table>
            <thead>
                <tr><th>Metric</th><th>Value</th></tr>
            </thead>
            <tbody>
                @foreach ($totals as $total)
                    <tr><td>{{ $total['label'] }}</td><td>{{ $total['value'] }}</td></tr>
                @endforeach
            </tbody>
        </table>
    @endif
</body>
</html>
