export default async function handler(req, res) {
  const CRON_SECRET = process.env.CRON_SECRET;
  const authHeader = req.headers.authorization;
  if (CRON_SECRET && authHeader !== `Bearer ${CRON_SECRET}`) {
    return res.status(401).json({ error: 'Unauthorized' });
  }

  const ONESIGNAL_APP_ID = process.env.ONESIGNAL_APP_ID;
  const ONESIGNAL_REST_KEY = process.env.ONESIGNAL_REST_KEY;

  if (!ONESIGNAL_APP_ID || !ONESIGNAL_REST_KEY) {
    return res.status(500).json({ error: 'Missing OneSignal credentials' });
  }

  try {
    const usersRes = await fetch(
      `https://api.onesignal.com/apps/${ONESIGNAL_APP_ID}/users?limit=300`,
      {
        headers: {
          'Authorization': `Basic ${ONESIGNAL_REST_KEY}`,
          'Content-Type': 'application/json'
        }
      }
    );
    const usersData = await usersRes.json();
    const users = usersData.users || [];

    const results = [];
    const hour = new Date().getHours();
    let greeting = '⏰ Reminder';
    if (hour >= 9 && hour < 12) greeting = '☀️ Good Morning';
    else if (hour >= 16 && hour < 18) greeting = '🌤️ Good Afternoon';
    else if (hour >= 20) greeting = '🌙 Good Evening';

    for (const user of users) {
      const name = user.tags?.name || 'Student';
      const source = user.tags?.source || 'aone';
      const completedStr = user.tags?.completed || '';
      const completed = completedStr ? completedStr.split(',') : [];

      let nextChapter = null;
      for (let i = 1; i <= 18; i++) {
        if (!completed.includes(`${source}_ch${i}`)) {
          nextChapter = i;
          break;
        }
      }
      if (!nextChapter) continue;

      const sourceName = source === 'tanu' ? 'Tanu Classes' : 'A One';
      const title = `${greeting}, ${name}!`;
      const message = `Chapter ${nextChapter} pending hai (${sourceName}). Abhi test do!`;

      const sendRes = await fetch('https://api.onesignal.com/notifications', {
        method: 'POST',
        headers: {
          'Authorization': `Basic ${ONESIGNAL_REST_KEY}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          app_id: ONESIGNAL_APP_ID,
          include_subscription_ids: [user.subscription_id],
          headings: { en: title },
          contents: { en: message },
          url: 'https://studycare1.github.io/HomeScience/Chapterwise.html'
        })
      });

      results.push({ name, nextChapter, source: sourceName, status: sendRes.status });
    }

    return res.status(200).json({ sent: results.length, details: results });
  } catch (e) {
    return res.status(500).json({ error: e.message });
  }
}
