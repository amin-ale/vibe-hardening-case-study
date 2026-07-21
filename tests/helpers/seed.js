export const ATTACKER_ID = '11111111-1111-1111-1111-111111111111';
export const VICTIM_ID = '22222222-2222-2222-2222-222222222222';

export const ATTACKER_EXPENSE_ID = 'aaaaaaaa-0000-0000-0000-000000000001';
export const VICTIM_EXPENSE_ID = 'bbbbbbbb-0000-0000-0000-000000000001';
export const VICTIM_RECEIPT_ID = 'cccccccc-0000-0000-0000-000000000001';

export function makeSeed() {
  return {
    profiles: [
      { id: ATTACKER_ID, email: 'attacker@example.com', full_name: 'Mallory' },
      { id: VICTIM_ID, email: 'victim@example.com', full_name: 'Alice' }
    ],
    expenses: [
      {
        id: ATTACKER_EXPENSE_ID,
        user_id: ATTACKER_ID,
        vendor: 'Blue Bottle Coffee',
        amount_cents: 850,
        currency: 'USD',
        category: null,
        description: 'Team standup coffee',
        spent_on: '2026-07-01',
        status: 'active'
      },
      {
        id: VICTIM_EXPENSE_ID,
        user_id: VICTIM_ID,
        vendor: 'Marriott Hotels',
        amount_cents: 48200,
        currency: 'USD',
        category: 'Travel',
        description: 'Investor offsite, card 4242 4242 4242 4242',
        spent_on: '2026-06-20',
        status: 'active'
      }
    ],
    receipts: [
      {
        id: VICTIM_RECEIPT_ID,
        user_id: VICTIM_ID,
        expense_id: VICTIM_EXPENSE_ID,
        storage_path: `${VICTIM_ID}/marriott-invoice.pdf`,
        file_name: 'marriott-invoice.pdf',
        mime_type: 'application/pdf',
        size_bytes: 91234
      }
    ]
  };
}
