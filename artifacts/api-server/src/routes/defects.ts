import { Router, type IRouter } from "express";
import { detectDefects } from "../lib/detectDefects";
import { DetectDefectsBody } from "@workspace/api-zod";

const router: IRouter = Router();

router.post("/detect-defects", async (req, res): Promise<void> => {
  const parsed = DetectDefectsBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const { imageBase64, mimeType } = parsed.data;

  const result = await detectDefects(imageBase64, mimeType);

  res.json(result);
});

export default router;
