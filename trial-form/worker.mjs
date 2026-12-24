// Receives the free trial form on echlonlabs.com and emails it to the team.
const LINE = { name: 100, email: 200, company: 120 };

const line = (v, max) => String(v ?? '').replace(/[\u0000-\u001f\u007f\u2028\u2029]+/g, ' ').trim().slice(0, max);

export default {
  async fetch(request, env) {
    const json = (request.headers.get('Accept') ?? '').includes('application/json');
    const reply = (status, text) => new Response(
      json ? JSON.stringify(status === 200 ? { ok: true } : { error: text })
        : `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Echlon Labs</title><body style="font:20px/1.5 system-ui;margin:15vh auto;max-width:30em;padding:0 20px"><p>${text}</p><p><a href="${env.ORIGIN}/">Back to Echlon Labs</a></p>`,
      { status, headers: { 'Content-Type': json ? 'application/json' : 'text/html;charset=utf-8', 'Access-Control-Allow-Origin': env.ORIGIN, 'Cache-Control': 'no-store', Vary: 'Origin, Accept' } },
    );

    if (request.method !== 'POST') return reply(405, 'This address only takes the trial form.');
    if (request.headers.get('Origin') !== env.ORIGIN) return reply(403, 'Please use the form on echlonlabs.com.');
    if (Number(request.headers.get('Content-Length')) > 40000) return reply(413, 'That is too long. Please shorten it.');
    const { success } = await env.LIMIT.limit({ key: request.headers.get('CF-Connecting-IP') ?? 'unknown' });
    if (!success) return reply(429, 'Too many tries. Wait a minute, then send it again.');

    let form;
    try { form = await request.formData(); } catch { return reply(400, 'We could not read the form. Please try again.'); }
    if (form.get('leave_empty')) return reply(200, 'Thank you.');

    const name = line(form.get('name'), LINE.name), email = line(form.get('email'), LINE.email), company = line(form.get('company'), LINE.company);
    const job = String(form.get('job') ?? '').trim();
    if (!name) return reply(400, 'Please add your name.');
    if (!/^[^\s@,;<>"]+@[^\s@,;<>"]+\.[^\s@,;<>"]{2,}$/.test(email)) return reply(400, 'Please check your email address.');
    if (!job) return reply(400, 'Please tell us about the job.');
    if (job.length > 3000) return reply(400, 'Please keep the job under 3,000 characters.');

    try {
      await env.EMAIL.send({
        to: env.TO,
        from: { email: env.FROM, name: 'Echlon Labs website' },
        replyTo: { email, name },
        subject: `Free trial: ${name}${company ? `, ${company}` : ''}`,
        text: `Name: ${name}\nEmail: ${email}\nCompany: ${company || '(not given)'}\n\nThe job:\n${job}\n\nSent from the trial form on echlonlabs.com. Reply to this email to answer ${name}.`,
      });
    } catch (e) {
      console.error('trial form: email not sent', e.code, e.message);
      return reply(502, 'We could not send it just now.');
    }
    return reply(200, 'Thank you. We have your details and will write back by email.');
  },
};
