import OpenAI from "openai";
import { logger } from "./logger";

export interface Defect {
  id: string;
  type:
    | "crack"
    | "chip"
    | "stain"
    | "leak"
    | "finish_damage"
    | "uneven_surface"
    | "moisture"
    | "tile_damage"
    | "deformation"
    | "installation_defect"
    | "other";
  title: string;
  description: string;
  x: number;
  y: number;
  radius: number;
  confidence: number;
  editedByUser: boolean;
}

export interface DetectionResult {
  defects: Defect[];
  isMock: boolean;
  error: string | null;
}

const SYSTEM_PROMPT = `Ты — помощник строительного эксперта. Проанализируй фотографию строительного объекта и найди видимые строительные дефекты.

Ищи только визуально заметные дефекты:
- трещины;
- сколы;
- пятна;
- следы протечек;
- повреждения отделки;
- неровности;
- дефекты стен;
- дефекты пола;
- дефекты потолка;
- дефекты окон;
- дефекты дверей;
- повреждения плитки;
- отслоения;
- деформации;
- следы влаги;
- дефекты монтажных работ.

Верни только JSON без пояснений.

Формат ответа:

{
  "defects": [
    {
      "type": "crack | chip | stain | leak | finish_damage | uneven_surface | moisture | tile_damage | deformation | installation_defect | other",
      "title": "Короткое название дефекта на русском",
      "description": "Краткое описание дефекта на русском",
      "x": 0.5,
      "y": 0.5,
      "radius": 0.1,
      "confidence": 0.8
    }
  ]
}

Правила:
- x и y возвращай как относительные координаты от 0 до 1, где 0 — левый/верхний край изображения, 1 — правый/нижний край.
- radius возвращай как относительный радиус от 0 до 1.
- Если дефектов нет, верни: {"defects": []}
- Не выдумывай дефекты, если они не видны.
- Если не уверен, добавляй дефект только при confidence выше 0.5.
- Не возвращай текст вне JSON.`;

let openaiClient: OpenAI | null = null;

function getOpenAIClient(): OpenAI | null {
  if (!process.env.OPENAI_API_KEY) {
    return null;
  }
  if (!openaiClient) {
    openaiClient = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
  }
  return openaiClient;
}

function generateId(): string {
  return Math.random().toString(36).substring(2, 10);
}

export async function detectDefects(
  imageBase64: string,
  mimeType: string,
): Promise<DetectionResult> {
  const client = getOpenAIClient();
  if (!client) {
    logger.warn("OPENAI_API_KEY not set — returning mock defects");
    return mockDetectDefects();
  }

  try {
    const response = await client.chat.completions.create({
      model: "gpt-4o",
      messages: [
        {
          role: "user",
          content: [
            {
              type: "text",
              text: SYSTEM_PROMPT,
            },
            {
              type: "image_url",
              image_url: {
                url: `data:${mimeType};base64,${imageBase64}`,
                detail: "high",
              },
            },
          ],
        },
      ],
      max_tokens: 2000,
      temperature: 0.2,
    });

    const content = response.choices[0]?.message?.content;
    if (!content) {
      throw new Error("Empty response from OpenAI");
    }

    const jsonMatch = content.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      throw new Error("No JSON found in OpenAI response");
    }

    const parsed = JSON.parse(jsonMatch[0]) as {
      defects: Omit<Defect, "id" | "editedByUser">[];
    };

    const defects: Defect[] = (parsed.defects ?? []).map((d) => ({
      ...d,
      id: generateId(),
      editedByUser: false,
    }));

    return { defects, isMock: false, error: null };
  } catch (err) {
    const errorMsg =
      err instanceof Error ? err.message : "Unknown error from OpenAI";
    logger.error({ err }, "OpenAI API error — returning mock defects");
    const mock = mockDetectDefects();
    return { ...mock, error: errorMsg };
  }
}

export function mockDetectDefects(): DetectionResult {
  const defects: Defect[] = [
    {
      id: generateId(),
      type: "crack",
      title: "Трещина на стене",
      description: "Вертикальная трещина в верхней части стены",
      x: 0.3,
      y: 0.25,
      radius: 0.08,
      confidence: 0.9,
      editedByUser: false,
    },
    {
      id: generateId(),
      type: "stain",
      title: "Пятно сырости",
      description: "Следы влаги на поверхности, возможная протечка",
      x: 0.65,
      y: 0.55,
      radius: 0.1,
      confidence: 0.75,
      editedByUser: false,
    },
    {
      id: generateId(),
      type: "chip",
      title: "Скол штукатурки",
      description: "Отслоение и скол отделочного слоя",
      x: 0.5,
      y: 0.7,
      radius: 0.06,
      confidence: 0.85,
      editedByUser: false,
    },
  ];
  return { defects, isMock: true, error: null };
}
