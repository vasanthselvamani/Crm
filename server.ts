import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { createServer as createViteServer } from 'vite';
import { LocalCrmStorage } from './server/storage.ts';

const PORT = Number.parseInt(process.env.PORT || '3000', 10);

async function startServer() {
  const app = express();
  const storage = new LocalCrmStorage(process.cwd());

  app.use(express.json({ limit: '15mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.get('/api/bootstrap', (_req, res) => {
    try {
      res.json(storage.getBootstrap());
    } catch (err) {
      res.status(500).json({ error: (err as Error).message });
    }
  });

  app.post('/api/customers', async (req, res) => {
    try {
      const { forceDuplicate, ...input } = req.body || {};
      const result = await storage.createCustomer(input, Boolean(forceDuplicate));
      if (!result.ok) {
        return res.status(result.status).json({
          errors: result.errors,
          duplicate: result.duplicate,
        });
      }
      return res.status(201).json(result.customer);
    } catch (err) {
      return res.status(500).json({ errors: [(err as Error).message] });
    }
  });

  app.put('/api/customers/:id', async (req, res) => {
    try {
      const { forceDuplicate, ...input } = req.body || {};
      const result = await storage.updateCustomer(
        req.params.id,
        input,
        Boolean(forceDuplicate)
      );
      if (!result.ok) {
        return res.status(result.status).json({
          errors: result.errors,
          duplicate: result.duplicate,
        });
      }
      return res.json(result.customer);
    } catch (err) {
      return res.status(500).json({ errors: [(err as Error).message] });
    }
  });

  app.delete('/api/customers/:id', async (req, res) => {
    try {
      const mode = req.query.mode === 'archive' ? 'archive' : 'delete';
      const result = await storage.deleteOrArchiveCustomer(req.params.id, mode);
      if (!result.ok) {
        return res.status(result.status).json({ errors: result.errors });
      }
      return res.json({ ok: true });
    } catch (err) {
      return res.status(500).json({ errors: [(err as Error).message] });
    }
  });

  app.post('/api/customers/:id/feedback', async (req, res) => {
    try {
      const result = await storage.addCustomerFeedback(req.params.id, req.body || {});
      if (!result.ok) {
        return res.status(result.status).json({ errors: result.errors });
      }
      return res.status(201).json(result);
    } catch (err) {
      return res.status(500).json({ errors: [(err as Error).message] });
    }
  });

  app.post('/api/appointments', async (req, res) => {
    try {
      const result = await storage.createAppointment(req.body || {});
      if (!result.ok) {
        return res.status(result.status).json({ errors: result.errors });
      }
      return res.status(201).json(result);
    } catch (err) {
      return res.status(500).json({ errors: [(err as Error).message] });
    }
  });

  app.patch('/api/appointments/:id', async (req, res) => {
    try {
      const status = String(req.body?.status || '').trim();
      if (!status) {
        return res.status(400).json({ errors: ['Status is required.'] });
      }
      const result = await storage.updateAppointmentStatus(req.params.id, status);
      if (!result.ok) {
        return res.status(result.status).json({ errors: result.errors });
      }
      return res.json(result.appointment);
    } catch (err) {
      return res.status(500).json({ errors: [(err as Error).message] });
    }
  });

  app.put('/api/templates', async (req, res) => {
    try {
      const templates = Array.isArray(req.body?.templates) ? req.body.templates : [];
      const saved = await storage.updateTemplates(templates);
      return res.json({ templates: saved });
    } catch (err) {
      return res.status(500).json({ errors: [(err as Error).message] });
    }
  });

  app.put('/api/config', async (req, res) => {
    try {
      const saved = await storage.updateConfig(req.body || {});
      return res.json(saved);
    } catch (err) {
      return res.status(500).json({ errors: [(err as Error).message] });
    }
  });

  app.get('/api/export/:entity', (req, res) => {
    try {
      const entity = req.params.entity;
      if (
        entity !== 'customers' &&
        entity !== 'activities' &&
        entity !== 'appointments'
      ) {
        return res.status(400).json({ error: 'Unknown export entity.' });
      }
      const { filename, content } = storage.exportCsv(entity);
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      return res.send(content);
    } catch (err) {
      return res.status(500).json({ error: (err as Error).message });
    }
  });

  app.post('/api/import/customers', async (req, res) => {
    try {
      const csvText = String(req.body?.csvText || '');
      const mode = req.body?.mode === 'replace' ? 'replace' : 'append';
      const result = await storage.importCustomersCsv(csvText, mode);
      return res.json(result);
    } catch (err) {
      return res.status(500).json({ errors: [(err as Error).message] });
    }
  });

  app.get('/api/backup', (_req, res) => {
    try {
      const { filename, buffer } = storage.createBackupZip();
      res.setHeader('Content-Type', 'application/zip');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      return res.send(buffer);
    } catch (err) {
      return res.status(500).json({ error: (err as Error).message });
    }
  });

  app.post('/api/restore', async (req, res) => {
    try {
      const base64Zip = String(req.body?.base64Zip || '');
      if (!base64Zip) {
        return res.status(400).json({ errors: ['No ZIP payload provided.'] });
      }
      const zipBuffer = Buffer.from(base64Zip, 'base64');
      const result = await storage.restoreFromBackupZip(zipBuffer);
      return res.json(result);
    } catch (err) {
      return res.status(400).json({ errors: [(err as Error).message] });
    }
  });

  const isProd = process.env.NODE_ENV === 'production';
  const distDir = path.resolve(process.cwd(), 'dist');

  if (!isProd || !fs.existsSync(distDir)) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`LedgerLine CRM server running at http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
