module.exports = function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
  res.setHeader('Pragma', 'no-cache');
  res.setHeader('Expires', '0');
  res.setHeader('Content-Type', 'text/plain; charset=utf-8');

  if (req.method !== 'GET' && req.method !== 'HEAD') {
    return res.status(405).send('Method Not Allowed');
  }

  const validationKey = (process.env.PI_VALIDATION_KEY || '').trim();
  if (!validationKey) {
    return res.status(404).send('Validation key not configured');
  }

  if (req.method === 'HEAD') {
    return res.status(200).end();
  }

  return res.status(200).send(validationKey);
};
