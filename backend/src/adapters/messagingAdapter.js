/**
 * Messaging Adapter — Mock Implementation
 *
 * Replace the `sendMessage` function body with real API calls:
 *   - WhatsApp Business API: POST to graph.facebook.com/v18.0/{phone_id}/messages
 *   - Twilio: client.messages.create({ to, from, body })
 *   - Any SMS gateway: just swap the fetch/client call below
 *
 * The function signature must remain:
 *   sendMessage(to: string, body: string): Promise<{ success: boolean, messageId?: string, error?: string }>
 */

async function sendMessage(to, body) {
  // ─── MOCK: simulate network latency ───────────────────────────────────────
  await new Promise(r => setTimeout(r, Math.floor(Math.random() * 800) + 200));

  // Simulate ~5% failure rate for realism
  if (Math.random() < 0.05) {
    throw new Error('Simulated delivery failure (5% random rate)');
  }

  console.log(`[MSG] → ${to}: "${body.slice(0, 60)}..."`);
  return { success: true, messageId: `mock_${Date.now()}_${Math.random().toString(36).slice(2, 8)}` };
  // ─── END MOCK ─────────────────────────────────────────────────────────────

  // ─── REAL: WhatsApp Business API example (uncomment & fill in) ────────────
  // const res = await fetch(`https://graph.facebook.com/v18.0/${process.env.WA_PHONE_ID}/messages`, {
  //   method: 'POST',
  //   headers: { Authorization: `Bearer ${process.env.WA_TOKEN}`, 'Content-Type': 'application/json' },
  //   body: JSON.stringify({ messaging_product: 'whatsapp', to, type: 'text', text: { body } })
  // });
  // const data = await res.json();
  // if (!res.ok) throw new Error(data.error?.message || 'WA API error');
  // return { success: true, messageId: data.messages?.[0]?.id };
}

module.exports = { sendMessage };
