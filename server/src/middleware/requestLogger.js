export function requestLogger(req, res, next) {
  const startTime = process.hrtime.bigint();
  const path = (req.originalUrl || req.url || '/').split('?')[0];

  res.on('finish', () => {
    const durationMs = Number(process.hrtime.bigint() - startTime) / 1e6;
    console.log(
      JSON.stringify({
        level: 'info',
        event: 'http_request',
        method: req.method,
        path,
        statusCode: res.statusCode,
        durationMs: Number(durationMs.toFixed(2)),
        timestamp: new Date().toISOString(),
      })
    );
  });

  next();
}
