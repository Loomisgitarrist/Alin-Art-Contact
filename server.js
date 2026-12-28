
const http = require('http');

const PORT = process.env.PORT || 3000;
const KEY = process.env.AGENT_MAIL_API_KEY || '';
const INBOX = process.env.AGENT_MAIL_INBOX || 'loomylooagents@agentmail.to';
const TO = process.env.CONTACT_TO || 'loomis.green@gmx.de';

function cors(res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
}

function send(res, code, obj) {
  cors(res);
  res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(obj));
}

const server = http.createServer((req, res) => {
  if (req.method === 'OPTIONS') { cors(res); res.writeHead(204); return res.end();
  }
  if (req.method === 'GET') return send(res, 200, { ok: true, service: 'alin-art-contact' });
  if (req.method !== 'POST' || req.url.indexOf('/api/contact') !== 0) return send(res, 404, { ok: false, error: 'not found' });

  let body = '';
  req.on('data', c => { body += c; if (body.length > 200000) req.destroy(); });
  req.on('end', async () => {
    try {
      const d = JSON.parse(body || '{}');
      const name = (d.name || '').trim();
      const email = (d.email || '').trim();
      const tel = (d.tel || '').trim();
      const subject = (d.subject || '').trim();
      const message = (d.message || '').trim();
      if (!name || !email || !message) return send(res, 400, { ok: false, error: 'Name, E-Mail und Nachricht sind nötig.' });

      const text = [
        'Neue Anfrage über alin-art.com', '',
        'Name: ' + name,
        'E-Mail: ' + email,
        'Telefon: ' + (tel || '—'),
        'Betreff: ' + (subject || '—'), '',
        message, '',
        '— gesendet über das Kontaktformular auf alin-art.com'
      ].join('\n');

      const r = await fetch('https://api.agentmail.to/v0/inboxes/' + encodeURIComponent(INBOX) + '/messages/send', {
        method: 'POST',
        headers: { 'Authorization': 'Bearer ' + KEY, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          to: TO,
          reply_to: email,
          subject: 'Alin Art Anfrage: ' + (subject || name),
          text
        })
      });
      if (!r.ok) {
        const t = await r.text();
        console.error('agentmail error', r.status, t.slice(0, 300));
        return send(res, 502, { ok: false, error: 'Mail konnte nicht gesendet werden.' });
      }
      return send(res, 200, { ok: true, success: true });
    } catch (e) {
      console.error(e);
      return send(res, 500, { ok: false, error: 'Serverfehler' });
    }
  });
});

server.listen(PORT, () => console.log('contact service on ' + PORT));
