import cors from "cors";
import express from "express";
import { createSmsProvider, getProviderMode } from "./providers/index.js";
import {
  authenticateUserToken,
  cancelActivation,
  createActivationRecord,
  deleteUser,
  getActivation,
  getWallet,
  listActivations,
  listUsers,
  loginUser,
  registerUser,
  toggleUserStatus
} from "./store.js";
import type { UserAccount } from "./types.js";

async function currentUserFromRequest(req: express.Request): Promise<UserAccount | null> {
  const authorization = req.header("authorization");
  const match = authorization?.match(/^Bearer\s+(.+)$/i);
  return match ? authenticateUserToken(match[1]) : null;
}

async function requireAdmin(req: express.Request, res: express.Response): Promise<UserAccount | null> {
  const currentUser = await currentUserFromRequest(req);
  if (!currentUser) {
    res.status(401).json({ error: "Authentication required" });
    return null;
  }

  if (currentUser.role !== "admin") {
    res.status(403).json({ error: "Admin access required" });
    return null;
  }

  return currentUser;
}

export function createApp() {
  const app = express();
  const provider = createSmsProvider();

  app.use(cors());
  app.use(express.json());

  app.get("/health", (_req, res) => {
    res.json({
      ok: true,
      app: "SMS Verify Hub API",
      mode: getProviderMode()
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

  app.post("/auth/login", async (req, res, next) => {
    try {
      const { email, password } = req.body ?? {};
      if (typeof email !== "string" || typeof password !== "string") {
        res.status(400).json({ error: "email and password are required" });
        return;
      }
      res.json(await loginUser({ email, password }));
    } catch (error) {
      next(error);
    }
  });

  app.post("/auth/register", async (req, res, next) => {
    try {
      const { name, email, password } = req.body ?? {};
      if (typeof name !== "string" || typeof email !== "string" || typeof password !== "string") {
        res.status(400).json({ error: "name, email and password are required" });
        return;
      }
      res.status(201).json(await registerUser({ name, email, password }));
    } catch (error) {
      next(error);
    }
  });

  app.get("/admin/users", async (req, res, next) => {
    try {
      const admin = await requireAdmin(req, res);
      if (!admin) return;
      res.json(await listUsers());
    } catch (error) {
      next(error);
    }
  });

  app.post("/admin/users/:id/toggle-status", async (req, res, next) => {
    try {
      const admin = await requireAdmin(req, res);
      if (!admin) return;
      if (req.params.id === admin.id) {
        res.status(400).json({ error: "Admins cannot disable their own account" });
        return;
      }
      const user = await toggleUserStatus(req.params.id);
      if (!user) {
        res.status(404).json({ error: "User not found" });
        return;
      }
      res.json(user);
    } catch (error) {
      next(error);
    }
  });

  app.delete("/admin/users/:id", async (req, res, next) => {
    try {
      const admin = await requireAdmin(req, res);
      if (!admin) return;
      if (req.params.id === admin.id) {
        res.status(400).json({ error: "Admins cannot delete their own account" });
        return;
      }
      const deleted = await deleteUser(req.params.id);
      if (!deleted) {
        res.status(404).json({ error: "User not found" });
        return;
      }
      res.status(204).end();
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
    const status = error.message.includes("Insufficient")
      ? 402
      : error.message.includes("incorrect")
        ? 401
        : error.message.includes("disabled")
          ? 403
          : error.message.includes("registered")
            ? 409
            : error.message.includes("required") || error.message.includes("Password")
              ? 400
              : 500;
    res.status(status).json({ error: error.message });
  });

  return app;
}
