const { McpServer } = require('@modelcontextprotocol/sdk/server/mcp.js');
const { z } = require('zod');
const {
  TwinMcpError,
  listDiscoverableTwins,
  getPublicTwinProfile,
  askPublicTwin,
  comparePublicTwins,
} = require('../services/twinMcpService');
const { extractDigitalTwinProfileSchema } = require('./twinToolSchemas');

const toJsonContent = (payload) => ({
  content: [
    {
      type: 'text',
      text: JSON.stringify(payload, null, 2),
    },
  ],
});

const toErrorContent = (err) => ({
  isError: true,
  content: [
    {
      type: 'text',
      text:
        err instanceof TwinMcpError
          ? err.message
          : 'Unable to complete this Digital Twin request right now.',
    },
  ],
});

const createDigitalTwinMcpServer = () => {
  const server = new McpServer({
    name: 'digital-twin-mcp',
    version: '1.0.0',
  });

  server.registerTool(
    'list_public_twins',
    {
      description:
        'Discover publicly listed and indexable Digital Twin candidates with optional search, skill, and limit filters. Returns redacted summaries without contact PII.',
      inputSchema: {
        search: z.string().trim().max(100).optional(),
        skill: z.string().trim().max(80).optional(),
        limit: z.number().int().min(1).max(20).optional(),
      },
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: false,
      },
    },
    async ({ search, skill, limit }) => {
      try {
        const result = await listDiscoverableTwins({ search, skill, limit });
        return toJsonContent(result);
      } catch (err) {
        return toErrorContent(err);
      }
    }
  );

  server.registerTool(
    'get_twin_profile',
    {
      description:
        'Fetch a candidate Digital Twin public structured profile (bio, skills, experience, education, tone) by slug. Excludes all contact PII and raw resume text.',
      inputSchema: {
        slug: z.string().trim().min(1).max(120),
      },
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: false,
      },
    },
    async ({ slug }) => {
      try {
        const profile = await getPublicTwinProfile(slug);
        if (!profile) {
          return {
            isError: true,
            content: [
              {
                type: 'text',
                text: 'Digital Twin not found or currently paused.',
              },
            ],
          };
        }
        return toJsonContent(profile);
      } catch (err) {
        return toErrorContent(err);
      }
    }
  );

  server.registerTool(
    'ask_digital_twin',
    {
      description:
        'Ask a candidate AI Digital Twin a grounded recruiter question by slug. Conversations are rate-limited per slug and logged to the candidate Recruiter Feed.',
      inputSchema: {
        slug: z.string().trim().min(1).max(120),
        question: z.string().trim().min(1).max(500),
        visitorName: z.string().trim().max(80).optional(),
      },
      annotations: {
        readOnlyHint: false,
        destructiveHint: false,
        idempotentHint: false,
        openWorldHint: true,
      },
    },
    async ({ slug, question, visitorName }) => {
      try {
        const result = await askPublicTwin({ slug, question, visitorName });
        return toJsonContent(result);
      } catch (err) {
        return toErrorContent(err);
      }
    }
  );

  server.registerTool(
    'compare_twins',
    {
      description:
        'Compare 2 to 3 public Digital Twin candidates side-by-side by slug with shared skills, unique skills per candidate, and optional focusSkills matching.',
      inputSchema: {
        slugs: z.array(z.string().trim().min(1).max(120)).min(2).max(3),
        focusSkills: z.array(z.string().trim().min(1).max(80)).max(20).optional(),
      },
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: false,
      },
    },
    async ({ slugs, focusSkills }) => {
      try {
        const result = await comparePublicTwins({ slugs, focusSkills });
        return toJsonContent(result);
      } catch (err) {
        return toErrorContent(err);
      }
    }
  );

  server.registerTool(
    'extract_digital_twin_profile',
    {
      description:
        'Validate and normalize a structured Digital Twin resume extraction payload against the canonical schema used by ingestion and Gemini tool calling.',
      inputSchema: extractDigitalTwinProfileSchema.shape,
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: false,
      },
    },
    async (args) => {
      const parsed = extractDigitalTwinProfileSchema.safeParse(args);
      if (!parsed.success) {
        return {
          isError: true,
          content: [
            {
              type: 'text',
              text: parsed.error.issues?.[0]?.message || 'Invalid Digital Twin profile payload.',
            },
          ],
        };
      }
      return toJsonContent(parsed.data);
    }
  );

  return server;
};

module.exports = {
  createDigitalTwinMcpServer,
};
