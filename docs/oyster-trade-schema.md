# Oyster Trade Schema

This document defines the **Oyster_Trade** object and related types so that export/import, CSV mapping, mobile apps, or pro add-ons can integrate with a single source of truth.

## Trade object (Oyster_Trade)

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `id` | string | Yes | Unique identifier (UUID or integer string from API). |
| `symbol` | string | Yes | Instrument symbol (e.g. `AAPL`, `ES`). Non-empty. |
| `direction` | `"long"` \| `"short"` | Yes | Position direction. |
| `entry_price` | number | Yes | Entry price. Must be > 0. |
| `exit_price` | number | Yes | Exit price. Must be > 0. |
| `timestamp` | string | Yes | ISO 8601 datetime (e.g. `2025-02-19T14:30:00.000Z`). |
| `result` | `"win"` \| `"loss"` \| `"break-even"` | Yes | Outcome of the trade. |
| `notes` | string \| null | No | Free-form journal notes. |
| `screenshot_url` | string \| null | No | URL or path to attached screenshot (PNG/JPEG/WebP). |
| `setup` | string \| null | No | Setup name (strategy label). Max 50 characters. |
| `account_type` | `"demo"` \| `"live"` | No | Default `"live"`. |

### Example (JSON)

```json
{
  "id": "42",
  "symbol": "AAPL",
  "direction": "long",
  "entry_price": 150.25,
  "exit_price": 151.50,
  "timestamp": "2025-02-19T14:30:00.000Z",
  "result": "win",
  "notes": "Bounced off VWAP.",
  "screenshot_url": "/uploads/abc.png",
  "setup": "Breakout",
  "account_type": "live"
}
```

### Semantics

- **result**: Derived from `direction`, `entry_price`, and `exit_price` if not provided on create (long: exit > entry = win; short: exit < entry = win).
- **timestamp**: Stored and returned as ISO 8601. All dates in API responses use this format.
- **screenshot_url**: In export/vault, screenshots may be bundled separately; the field holds a path or key into that bundle.

## CSV export columns

The Trades page CSV export uses these headers (same semantics as above):

`id`, `symbol`, `direction`, `entry_price`, `exit_price`, `timestamp`, `result`, `notes`, `setup`, `account_type`

A universal CSV mapper should map broker columns to these names (or to the Trade object fields).

## API and storage

- **REST API**: `GET /trades` returns an array of Trade objects. `POST /trades` accepts the same fields (without `id`; `timestamp` and `result` optional with server-side defaults).
- **SQLite**: The `trades` table matches this schema; `id` is INTEGER PRIMARY KEY AUTOINCREMENT and returned as string to the client.
- **Vault**: The `.oyster` encrypted export contains the SQLite DB (or equivalent) and optional screenshot assets; restoring yields data conforming to this schema.
