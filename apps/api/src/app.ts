import cors from "cors";
import express from "express";
import { createSmsProvider } from "./providers/index.js";
import {
  cancelActivation,
  createActivationRecord,
  getActivation,
  getWallet,
  listActivations
} from "./store.js";

export function createApp() {
  const app = express();
  const provider = createSmsProvider();

  app.use(cors());
  app.use(express.json());

  app.get("/health", (_req, res) => {
    res.json({
      ok: true,
      app: "SMS Verify Hub API",
      mode: process.env.SMS_PROVIDER === "herosms" ? "herosms" : "mock"
    });
  });

  app.get("/catalog/countries", async (_req, res, next) => {
    try {
      res.json(await provider.listCountries());
    } catch (error) {
      next(error);
    }
  });

  app.get("/catalog/services", async (req, res, next) => {
    try {
      const country =
        typeof req.query.country === "string" ? req.query.country.toUpperCase() : undefined;
      res.json(await provider.listServices(country));
    } catch (error) {
      next(error);
    }
  });

  app.get("/wallet", async (_req, res, next) => {
    try {
      res.json(await getWallet());
    } catch (error) {
      next(error);
    }
  });

  app.get("/activations", async (_req, res, next) => {
    try {
      res.json(await listActivations());
    } catch (error) {
      next(error);
    }
  });

  app.get("/activations/:id", async (req, res, next) => {
    try {
      const activation = await getActivation(req.params.id);
      if (!activation) {
        res.status(404).json({ error: "Activation not found" });
        return;
      }
      res.json(activation);
    } catch (error) {
      next(error);
    }
  });

  app.post("/activations", async (req, res, next) => {
    try {
      const { countryCode, serviceId } = req.body ?? {};
      if (typeof countryCode !== "string" || typeof serviceId !== "string") {
        res.status(400).json({ error: "countryCode and serviceId are required" });
        return;
      }

      const services = await provider.listServices(countryCode.toUpperCase());
      const service = services.find((item) => item.id === serviceId);
      if (!service) {
        res.status(404).json({ error: "Service not available for this country" });
        return;
      }

      const providerActivation = await provider.createActivation({
        countryCode: countryCode.toUpperCase(),
        serviceId
      });

      const activation = await createActivationRecord({
        serviceId,
        countryCode: countryCode.toUpperCase(),
        phoneNumber: providerActivation.phoneNumber,
        hiddenOtpCode: providerActivation.otpCode,
        otpAvailableAt: providerActivation.availableAt,
        expiresAt: providerActivation.expiresAt,
        price: service.price
      });

      res.status(201).json(activation);
    } catch (error) {
      next(error);
    }
  });

  app.post("/activations/:id/cancel", async (req, res, next) => {
    try {
      const activation = await cancelActivation(req.params.id);
      if (!activation) {
        res.status(404).json({ error: "Activation not found" });
        return;
      }
      await provider.cancelActivation({ activationId: req.params.id });
      res.json(activation);
    } catch (error) {
      next(error);
    }
  });

  app.use((error: Error, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    const status = error.message.includes("Insufficient") ? 402 : 500;
    res.status(status).json({ error: error.message });
  });

  return app;
}
