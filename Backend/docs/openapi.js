const resolveServerUrl = () => {
  const configured = process.env.API_PUBLIC_URL;
  if (typeof configured === 'string' && configured.trim()) {
    return configured.trim().replace(/\/+$/, '');
  }
  const port = process.env.PORT || 5000;
  return `http://localhost:${port}`;
};

const openApiSpec = {
  openapi: '3.0.3',
  info: {
    title: 'Digital Twin API',
    version: '1.0.0',
    description:
      'REST API for OTP-verified candidate accounts, 5 MB PDF/DOCX resume ingestion (3-layer binary security, prompt-injection guard, and resume verification), Gemini strict JSON schema extraction, 3D WebGL skill mapping, privacy-first isIndexable search discovery with dynamic /sitemap.xml, STAR-grounded recruiter Q&A, and real-time voice readiness paired with the /ws/voice/{slug} WebSocket upgrade gateway (Gemini Live native audio with PII-redacted transcript persistence into TwinConversations).',
  },
  servers: [
    {
      url: resolveServerUrl(),
      description: 'Active API Server',
    },
    {
      url: '/',
      description: 'Relative Server Origin',
    },
  ],
  tags: [
    {
      name: 'System & SEO',
      description:
        'Database/AI readiness checks, dynamic XML sitemap generation, and avatar static assets.',
    },
    {
      name: 'Authentication',
      description:
        'Email OTP registration, password recovery, user JWT sessions, and magic-byte validated profile avatars.',
    },
    {
      name: 'Digital Twins',
      description:
        'Resume PDF/DOCX ingestion with 3-layer security verification, twin archive management, edit-token issuance, and profile updates.',
    },
    {
      name: 'Public Chat & Analytics',
      description:
        'Zero-login STAR-grounded recruiter chat and owner-authorized inquiry analytics.',
    },
    {
      name: 'A2A Protocol',
      description:
        'Agent-to-Agent (A2A v0.3.0) ES256-signed Agent Card discovery, EC P-256 JWKS, JSON-RPC 2.0 execution, real-time SSE streaming, and owner task telemetry.',
    },
    {
      name: 'Real-Time Voice',
      description:
        'Voice readiness status endpoint paired with the WebSocket upgrade gateway at /ws/voice/{slug} (16 kHz PCM capture, 24 kHz PCM playback, barge-in interruption, shared 120 req / 24h per-twin quota, and PII-redacted transcript persistence into TwinConversations).',
    },
  ],
  components: {
    securitySchemes: {
      BearerAuth: {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
        description:
          'User session JWT returned by POST /api/auth/login (7d expiry) or 30d editToken JWT (scope twin:edit) required on PATCH /api/twins/{slug} and accepted for twin PII/analytics checks.',
      },
      EditTokenAuth: {
        type: 'apiKey',
        in: 'header',
        name: 'x-edit-token',
        description:
          '30-day twin edit JWT issued at twin creation or via POST /api/twins/my-twins/{slug}/edit-token for guest twin updates, owner PII retrieval, and analytics access.',
      },
    },
    schemas: {
      ErrorResponse: {
        type: 'object',
        required: ['success', 'message', 'error'],
        properties: {
          success: { type: 'boolean', example: false },
          code: { type: 'string', example: 'VALIDATION_ERROR' },
          message: { type: 'string', example: 'Invalid request payload.' },
          error: { type: 'string', example: 'Invalid request payload.' },
        },
      },
      RateLimitErrorResponse: {
        type: 'object',
        required: ['success', 'message', 'error', 'retryAfterSeconds'],
        properties: {
          success: { type: 'boolean', example: false },
          message: {
            type: 'string',
            example: 'Too many requests. Please slow down and try again shortly.',
          },
          error: {
            type: 'string',
            example: 'Too many requests. Please slow down and try again shortly.',
          },
          retryAfterSeconds: { type: 'integer', minimum: 1, example: 45 },
        },
      },
      SpeakingTone: {
        type: 'string',
        enum: [
          'Professional',
          'Direct & Technical',
          'Confident & Executive',
          'Friendly & Conversational',
        ],
        default: 'Professional',
      },
      ExperienceItem: {
        type: 'object',
        properties: {
          role: { type: 'string', example: 'Senior Backend Engineer' },
          company: { type: 'string', example: 'Northwind Systems' },
          duration: { type: 'string', example: '2022 - Present' },
          description: {
            type: 'string',
            example: 'Architected high-throughput API gateways and reduced p99 latency by 42%.',
          },
        },
      },
      EducationItem: {
        type: 'object',
        properties: {
          degree: { type: 'string', example: 'B.Tech in Information & Communication Technology' },
          institution: { type: 'string', example: 'State Institute of Technology' },
          year: { type: 'string', example: '2021' },
        },
      },
      UserProfile: {
        type: 'object',
        properties: {
          id: { type: 'integer', example: 12 },
          name: { type: 'string', example: 'Aarav Mehta' },
          phone: { type: 'string', nullable: true, example: '+1 555 010 4920' },
          email: { type: 'string', format: 'email', example: 'aarav@example.com' },
          avatarUrl: {
            type: 'string',
            nullable: true,
            example: '/uploads/avatars/avatar-12-9d4e7f.png',
          },
          authProvider: { type: 'string', enum: ['LOCAL', 'GOOGLE'], example: 'LOCAL' },
          hasPassword: { type: 'boolean', example: true },
          isVerified: { type: 'boolean', example: true },
          verifiedAt: { type: 'string', format: 'date-time', nullable: true },
          lastLoginAt: { type: 'string', format: 'date-time', nullable: true },
          loginCount: { type: 'integer', example: 4 },
          createdAt: { type: 'string', format: 'date-time' },
        },
      },
      LoginLogItem: {
        type: 'object',
        properties: {
          id: { type: 'integer', example: 88 },
          loggedInAt: { type: 'string', format: 'date-time' },
          ipAddress: { type: 'string', nullable: true, example: '127.0.0.1' },
          status: { type: 'string', enum: ['SUCCESS', 'FAILED'], example: 'SUCCESS' },
        },
      },
      TwinPublicDossier: {
        type: 'object',
        description:
          'Public Digital Twin payload returned to unauthenticated viewers. Sensitive PII (email, phone, resumeId) is omitted and rawResumeText is never returned.',
        properties: {
          id: { type: 'integer', example: 7 },
          userId: { type: 'integer', nullable: true, example: 12 },
          name: { type: 'string', example: 'Aarav Mehta' },
          title: { type: 'string', nullable: true, example: 'Principal Systems Engineer' },
          bio: { type: 'string', nullable: true },
          skills: {
            type: 'array',
            items: { type: 'string' },
            example: ['Node.js', 'MySQL', 'React', 'Three.js'],
          },
          experience: {
            type: 'array',
            items: { $ref: '#/components/schemas/ExperienceItem' },
          },
          education: {
            type: 'array',
            items: { $ref: '#/components/schemas/EducationItem' },
          },
          tone: { $ref: '#/components/schemas/SpeakingTone' },
          publicSlug: { type: 'string', example: 'aarav-mehta-9f1a2c' },
          isIndexable: { type: 'boolean', example: false },
          isActive: { type: 'boolean', example: true },
          createdAt: { type: 'string', format: 'date-time' },
          updatedAt: { type: 'string', format: 'date-time' },
        },
      },
      TwinOwnerDossier: {
        allOf: [
          { $ref: '#/components/schemas/TwinPublicDossier' },
          {
            type: 'object',
            description:
              'Authorized Digital Twin payload including resumeId, email, and phone for authenticated owners and valid edit-token holders. rawResumeText is always excluded.',
            properties: {
              resumeId: { type: 'string', example: '1733829104210-a91c3f' },
              email: { type: 'string', format: 'email', nullable: true },
              phone: { type: 'string', nullable: true },
            },
          },
        ],
      },
      TwinArchiveItem: {
        allOf: [
          { $ref: '#/components/schemas/TwinOwnerDossier' },
          {
            type: 'object',
            properties: {
              conversationCount: { type: 'integer', example: 5 },
              lastInquiryAt: { type: 'string', format: 'date-time', nullable: true },
            },
          },
        ],
      },
      TwinUpdatePayload: {
        type: 'object',
        minProperties: 1,
        properties: {
          bio: { type: 'string', minLength: 1, maxLength: 15000 },
          title: { type: 'string', maxLength: 120 },
          tone: { $ref: '#/components/schemas/SpeakingTone' },
          skills: {
            type: 'array',
            maxItems: 40,
            items: { type: 'string', minLength: 1, maxLength: 80 },
          },
          isIndexable: { type: 'boolean' },
          isActive: { type: 'boolean' },
        },
      },
      TwinStatusPayload: {
        type: 'object',
        required: ['isActive'],
        properties: {
          isActive: { type: 'boolean', example: false },
        },
      },
      ChatHistoryItem: {
        type: 'object',
        required: ['role', 'text'],
        properties: {
          role: { type: 'string', enum: ['user', 'model'] },
          text: { type: 'string', maxLength: 4000 },
        },
      },
      ChatRequest: {
        type: 'object',
        required: ['message'],
        properties: {
          message: {
            type: 'string',
            minLength: 1,
            maxLength: 1000,
            example: 'Tell me about your experience scaling Node.js APIs.',
          },
          visitorName: {
            type: 'string',
            maxLength: 80,
            example: 'Technical Recruiter',
          },
          history: {
            type: 'array',
            maxItems: 50,
            items: { $ref: '#/components/schemas/ChatHistoryItem' },
          },
        },
      },
      ChatResponse: {
        type: 'object',
        required: ['reply'],
        properties: {
          reply: {
            type: 'string',
            example:
              'At Northwind Systems, I led the migration to an Express 5 gateway with connection pooling...',
          },
        },
      },
      TwinConversationItem: {
        type: 'object',
        properties: {
          id: { type: 'integer', example: 42 },
          twinId: { type: 'integer', example: 7 },
          visitorName: { type: 'string', example: 'Anonymous Recruiter' },
          question: { type: 'string' },
          aiResponse: { type: 'string', nullable: true },
          createdAt: { type: 'string', format: 'date-time' },
        },
      },
      A2AAgentSkill: {
        type: 'object',
        properties: {
          id: { type: 'string', example: 'technical-interview' },
          name: { type: 'string', example: 'Technical Interview' },
          description: { type: 'string' },
          tags: {
            type: 'array',
            items: { type: 'string' },
          },
          examples: {
            type: 'array',
            items: { type: 'string' },
          },
        },
      },
      A2AAgentCard: {
        type: 'object',
        description:
          'Canonical A2A v0.3.0 Agent Card signed with a detached ES256 JWS in signatures[0].',
        properties: {
          protocolVersion: { type: 'string', example: '0.3.0' },
          version: { type: 'string', example: '1.0.0' },
          name: { type: 'string', example: 'Digital Twin Directory Agent' },
          description: { type: 'string' },
          url: { type: 'string', example: 'http://localhost:3000/a2a' },
          documentationUrl: { type: 'string', example: 'http://localhost:3000/how-it-works' },
          preferredTransport: { type: 'string', example: 'JSONRPC' },
          defaultInputModes: {
            type: 'array',
            items: { type: 'string' },
            example: ['text/plain', 'application/json'],
          },
          defaultOutputModes: {
            type: 'array',
            items: { type: 'string' },
            example: ['text/plain', 'application/json'],
          },
          capabilities: {
            type: 'object',
            properties: {
              streaming: { type: 'boolean', example: true },
              pushNotifications: { type: 'boolean', example: false },
              stateTransitionHistory: { type: 'boolean', example: true },
            },
          },
          skills: {
            type: 'array',
            items: { $ref: '#/components/schemas/A2AAgentSkill' },
          },
          extensions: {
            type: 'object',
            additionalProperties: true,
          },
          signatures: {
            type: 'array',
            items: {
              type: 'object',
              required: ['protected', 'signature'],
              properties: {
                protected: { type: 'string' },
                signature: { type: 'string' },
              },
            },
          },
        },
      },
      A2AJwksResponse: {
        type: 'object',
        required: ['keys'],
        properties: {
          keys: {
            type: 'array',
            items: {
              type: 'object',
              required: ['kty', 'crv', 'x', 'y', 'alg', 'use', 'kid'],
              properties: {
                kty: { type: 'string', example: 'EC' },
                crv: { type: 'string', example: 'P-256' },
                x: { type: 'string' },
                y: { type: 'string' },
                alg: { type: 'string', example: 'ES256' },
                use: { type: 'string', example: 'sig' },
                kid: { type: 'string', example: 'dt-a2a-2ee16416d891' },
              },
            },
          },
        },
      },
      A2AJsonRpcRequest: {
        type: 'object',
        required: ['jsonrpc', 'id', 'method', 'params'],
        properties: {
          jsonrpc: { type: 'string', enum: ['2.0'], example: '2.0' },
          id: {
            oneOf: [
              { type: 'string', maxLength: 128 },
              { type: 'number' },
            ],
            example: 'req-1',
          },
          method: {
            type: 'string',
            enum: ['message/send', 'message/stream', 'tasks/get', 'tasks/cancel'],
            example: 'message/send',
          },
          params: {
            type: 'object',
            additionalProperties: true,
            example: {
              message: {
                role: 'user',
                parts: [
                  {
                    kind: 'text',
                    text: 'Verify candidate credentials and core skills.',
                  },
                ],
              },
              metadata: {
                skillId: 'credential-verification',
                callerAgentName: 'Recruiter Agent',
              },
            },
          },
        },
      },
      A2AJsonRpcSuccess: {
        type: 'object',
        required: ['jsonrpc', 'id', 'result'],
        properties: {
          jsonrpc: { type: 'string', enum: ['2.0'], example: '2.0' },
          id: {
            oneOf: [{ type: 'string' }, { type: 'number' }],
            example: 'req-1',
          },
          result: {
            type: 'object',
            additionalProperties: true,
          },
        },
      },
      A2AJsonRpcError: {
        type: 'object',
        required: ['jsonrpc', 'id', 'error'],
        properties: {
          jsonrpc: { type: 'string', enum: ['2.0'], example: '2.0' },
          id: {
            oneOf: [{ type: 'string' }, { type: 'number' }, { type: 'null' }],
            nullable: true,
          },
          error: {
            type: 'object',
            required: ['code', 'message'],
            properties: {
              code: {
                type: 'integer',
                description:
                  'Standard JSON-RPC codes (-32700, -32600, -32601, -32602, -32603) and A2A codes (-32001 task/twin not found or paused, -32002 task not cancelable, -32029 rate limit or daily shared quota exceeded).',
                example: -32001,
              },
              message: { type: 'string', example: 'A2A task not found for this Digital Twin.' },
              data: { type: 'object', additionalProperties: true },
            },
          },
        },
      },
      A2ATaskSummary: {
        type: 'object',
        properties: {
          id: { type: 'string', format: 'uuid' },
          contextId: { type: 'string' },
          skillId: {
            type: 'string',
            enum: ['technical-interview', 'role-fit-evaluation', 'credential-verification'],
          },
          callerAgentName: { type: 'string', example: 'Acme Recruiter Agent' },
          state: {
            type: 'string',
            enum: ['submitted', 'working', 'input-required', 'completed', 'failed', 'canceled'],
          },
          metadata: { type: 'object', additionalProperties: true },
          artifacts: {
            type: 'array',
            items: { type: 'object', additionalProperties: true },
          },
          createdAt: { type: 'string', format: 'date-time' },
          updatedAt: { type: 'string', format: 'date-time' },
        },
      },
    },
    responses: {
      BadRequest: {
        description: 'Validation or payload error.',
        content: {
          'application/json': {
            schema: { $ref: '#/components/schemas/ErrorResponse' },
          },
        },
      },
      Unauthorized: {
        description: 'Missing, invalid, or expired authentication/edit token.',
        content: {
          'application/json': {
            schema: { $ref: '#/components/schemas/ErrorResponse' },
          },
        },
      },
      Forbidden: {
        description: 'Authenticated user or token does not own or match the target resource.',
        content: {
          'application/json': {
            schema: { $ref: '#/components/schemas/ErrorResponse' },
          },
        },
      },
      TwinPaused: {
        description: 'Public link for this Digital Twin has been temporarily paused by its owner.',
        content: {
          'application/json': {
            schema: {
              type: 'object',
              properties: {
                success: { type: 'boolean', example: false },
                paused: { type: 'boolean', example: true },
                code: { type: 'string', example: 'TWIN_PAUSED' },
                message: {
                  type: 'string',
                  example: 'This Digital Twin link has been temporarily paused by the candidate.',
                },
              },
            },
          },
        },
      },
      NotFound: {
        description: 'Requested resource does not exist.',
        content: {
          'application/json': {
            schema: { $ref: '#/components/schemas/ErrorResponse' },
          },
        },
      },
      RateLimited: {
        description: 'Rate limit exceeded for IP window or OTP resend cooldown.',
        headers: {
          'Retry-After': {
            schema: { type: 'integer', example: 45 },
            description: 'Seconds until client may retry the request.',
          },
          RateLimit: {
            schema: { type: 'string', example: 'limit=15, remaining=0, reset=45' },
            description: 'IETF draft-7 quota status header.',
          },
          'RateLimit-Policy': {
            schema: { type: 'string', example: '15;w=900' },
            description: 'IETF draft-7 active window policy.',
          },
        },
        content: {
          'application/json': {
            schema: { $ref: '#/components/schemas/RateLimitErrorResponse' },
          },
        },
      },
      InternalError: {
        description: 'Unexpected internal server error.',
        content: {
          'application/json': {
            schema: { $ref: '#/components/schemas/ErrorResponse' },
          },
        },
      },
    },
  },
  paths: {
    '/api/health': {
      get: {
        tags: ['System & SEO'],
        summary: 'Check service and database readiness',
        description: 'Verifies MySQL Sequelize connection and Gemini API key presence. Not rate-limited.',
        responses: {
          200: {
            description: 'API and MySQL database are healthy.',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    status: { type: 'string', example: 'ok' },
                    db: { type: 'string', example: 'connected' },
                    geminiConfigured: { type: 'boolean', example: true },
                    uptimeSeconds: { type: 'integer', example: 1482 },
                    timestamp: { type: 'string', format: 'date-time' },
                  },
                },
              },
            },
          },
          503: {
            description: 'Database connectivity check failed.',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    status: { type: 'string', example: 'degraded' },
                    db: { type: 'string', example: 'disconnected' },
                    geminiConfigured: { type: 'boolean', example: true },
                    timestamp: { type: 'string', format: 'date-time' },
                  },
                },
              },
            },
          },
        },
      },
    },
    '/sitemap.xml': {
      get: {
        tags: ['System & SEO'],
        summary: 'Generate cached XML sitemap',
        description:
          'Returns public marketing routes plus up to 5000 Digital Twin URLs with isIndexable=true, cached in memory for 5 minutes.',
        responses: {
          200: {
            description: 'Valid sitemap XML document.',
            content: {
              'application/xml': {
                schema: { type: 'string' },
              },
            },
          },
        },
      },
    },
    '/uploads/avatars/{filename}': {
      get: {
        tags: ['System & SEO'],
        summary: 'Serve uploaded user avatar asset',
        description: 'Static image delivery with 7-day cache and Cross-Origin-Resource-Policy: cross-origin.',
        parameters: [
          {
            name: 'filename',
            in: 'path',
            required: true,
            schema: { type: 'string' },
            example: 'avatar-12-9d4e7f.png',
          },
        ],
        responses: {
          200: {
            description: 'Validated avatar image bytes.',
            content: {
              'image/png': { schema: { type: 'string', format: 'binary' } },
              'image/jpeg': { schema: { type: 'string', format: 'binary' } },
              'image/webp': { schema: { type: 'string', format: 'binary' } },
            },
          },
          404: { $ref: '#/components/responses/NotFound' },
        },
      },
    },
    '/api/auth/register': {
      post: {
        tags: ['Authentication'],
        summary: 'Register account and send 6-digit signup OTP',
        description: 'Rate-limited by authOtpLimiter (8 requests / 15 min per IP) and 60s resend cooldown.',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['name', 'phone', 'email', 'password'],
                properties: {
                  name: { type: 'string', minLength: 2, maxLength: 120 },
                  phone: { type: 'string', minLength: 7, maxLength: 20 },
                  email: { type: 'string', format: 'email', maxLength: 190 },
                  password: {
                    type: 'string',
                    minLength: 8,
                    maxLength: 72,
                    description: 'Must contain uppercase, lowercase, and numeric characters.',
                  },
                },
              },
            },
          },
        },
        responses: {
          201: {
            description: 'Unverified account queued and OTP dispatched.',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    success: { type: 'boolean', example: true },
                    message: { type: 'string' },
                    data: {
                      type: 'object',
                      properties: {
                        email: { type: 'string', format: 'email' },
                        otpExpiresInMinutes: { type: 'integer', example: 10 },
                        resendCooldownSeconds: { type: 'integer', example: 60 },
                      },
                    },
                  },
                },
              },
            },
          },
          400: { $ref: '#/components/responses/BadRequest' },
          409: {
            description: 'Verified account already exists for email.',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorResponse' },
              },
            },
          },
          429: { $ref: '#/components/responses/RateLimited' },
        },
      },
    },
    '/api/auth/verify-signup-otp': {
      post: {
        tags: ['Authentication'],
        summary: 'Verify 6-digit signup OTP and activate account',
        description:
          'Rate-limited by authVerifyLimiter (20 requests / 15 min per IP) plus 5 incorrect OTP attempts before code lock.',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['email', 'otp'],
                properties: {
                  email: { type: 'string', format: 'email', maxLength: 190 },
                  otp: { type: 'string', pattern: '^\\d{6}$', example: '482910' },
                },
              },
            },
          },
        },
        responses: {
          200: {
            description: 'Email verified and account marked active.',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    success: { type: 'boolean', example: true },
                    message: { type: 'string' },
                    data: {
                      type: 'object',
                      properties: {
                        user: { $ref: '#/components/schemas/UserProfile' },
                        confirmationEmailSent: { type: 'boolean', example: true },
                      },
                    },
                  },
                },
              },
            },
          },
          400: { $ref: '#/components/responses/BadRequest' },
          404: { $ref: '#/components/responses/NotFound' },
          429: { $ref: '#/components/responses/RateLimited' },
        },
      },
    },
    '/api/auth/resend-otp': {
      post: {
        tags: ['Authentication'],
        summary: 'Resend SIGNUP or RESET_PASSWORD 6-digit OTP',
        description: 'Rate-limited by authOtpLimiter (8 requests / 15 min per IP) and 60s per-email cooldown.',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['email', 'purpose'],
                properties: {
                  email: { type: 'string', format: 'email', maxLength: 190 },
                  purpose: { type: 'string', enum: ['SIGNUP', 'RESET_PASSWORD'] },
                },
              },
            },
          },
        },
        responses: {
          200: {
            description: 'Fresh OTP dispatched (generic message for RESET_PASSWORD).',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    success: { type: 'boolean', example: true },
                    message: { type: 'string' },
                    data: {
                      type: 'object',
                      properties: {
                        email: { type: 'string', format: 'email' },
                        otpExpiresInMinutes: { type: 'integer', example: 10 },
                        resendCooldownSeconds: { type: 'integer', example: 60 },
                      },
                    },
                  },
                },
              },
            },
          },
          400: { $ref: '#/components/responses/BadRequest' },
          404: { $ref: '#/components/responses/NotFound' },
          429: { $ref: '#/components/responses/RateLimited' },
        },
      },
    },
    '/api/auth/login': {
      post: {
        tags: ['Authentication'],
        summary: 'Authenticate verified candidate account',
        description: 'Rate-limited by authLoginLimiter (15 requests / 15 min per IP). Returns 7d JWT.',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['email', 'password'],
                properties: {
                  email: { type: 'string', format: 'email', maxLength: 190 },
                  password: { type: 'string', minLength: 1, maxLength: 72 },
                },
              },
            },
          },
        },
        responses: {
          200: {
            description: 'Authenticated successfully.',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    success: { type: 'boolean', example: true },
                    message: { type: 'string' },
                    data: {
                      type: 'object',
                      properties: {
                        token: { type: 'string' },
                        user: { $ref: '#/components/schemas/UserProfile' },
                        activeTwinSlug: { type: 'string', nullable: true },
                      },
                    },
                  },
                },
              },
            },
          },
          400: { $ref: '#/components/responses/BadRequest' },
          401: { $ref: '#/components/responses/Unauthorized' },
          403: {
            description: 'Account email OTP verification is still pending.',
            content: {
              'application/json': {
                schema: {
                  allOf: [
                    { $ref: '#/components/schemas/ErrorResponse' },
                    {
                      type: 'object',
                      properties: {
                        requiresVerification: { type: 'boolean', example: true },
                        email: { type: 'string', format: 'email' },
                      },
                    },
                  ],
                },
              },
            },
          },
          429: { $ref: '#/components/responses/RateLimited' },
        },
      },
    },
    '/api/auth/google': {
      post: {
        tags: ['Authentication'],
        summary: 'Authenticate or register via Google OAuth 2.0 authorization code',
        description:
          'Exchanges a one-time Google authorization code, cryptographically verifies the ID token and verified email claim, safely links existing verified accounts, and returns a 7d user JWT. Rate-limited by authLoginLimiter (15 requests / 15 min per IP).',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['code'],
                properties: {
                  code: {
                    type: 'string',
                    minLength: 10,
                    maxLength: 2048,
                    description: 'One-time Google Identity authorization code from postmessage flow.',
                  },
                },
              },
            },
          },
        },
        responses: {
          200: {
            description: 'Authenticated via Google successfully.',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    success: { type: 'boolean', example: true },
                    message: { type: 'string', example: 'Signed in with Google successfully.' },
                    data: {
                      type: 'object',
                      properties: {
                        token: { type: 'string' },
                        user: { $ref: '#/components/schemas/UserProfile' },
                        activeTwinSlug: { type: 'string', nullable: true },
                      },
                    },
                  },
                },
              },
            },
          },
          400: { $ref: '#/components/responses/BadRequest' },
          401: { $ref: '#/components/responses/Unauthorized' },
          409: {
            description: 'Email is already linked to a different Google subject ID.',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorResponse' },
              },
            },
          },
          429: { $ref: '#/components/responses/RateLimited' },
          503: {
            description: 'Google Sign-In environment credentials are not configured on the server.',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorResponse' },
              },
            },
          },
        },
      },
    },
    '/api/auth/forgot-password': {
      post: {
        tags: ['Authentication'],
        summary: 'Request password reset 6-digit OTP',
        description:
          'Rate-limited by authOtpLimiter (8 requests / 15 min per IP). Returns non-enumerating 200 response.',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['email'],
                properties: {
                  email: { type: 'string', format: 'email', maxLength: 190 },
                },
              },
            },
          },
        },
        responses: {
          200: {
            description: 'Generic confirmation returned.',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    success: { type: 'boolean', example: true },
                    message: { type: 'string' },
                    data: {
                      type: 'object',
                      properties: {
                        email: { type: 'string', format: 'email' },
                        otpExpiresInMinutes: { type: 'integer', example: 10 },
                        resendCooldownSeconds: { type: 'integer', example: 60 },
                      },
                    },
                  },
                },
              },
            },
          },
          400: { $ref: '#/components/responses/BadRequest' },
          429: { $ref: '#/components/responses/RateLimited' },
        },
      },
    },
    '/api/auth/reset-password': {
      post: {
        tags: ['Authentication'],
        summary: 'Reset account password with 6-digit OTP',
        description: 'Rate-limited by authVerifyLimiter (20 requests / 15 min per IP) and 5-attempt OTP lock.',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['email', 'otp', 'newPassword'],
                properties: {
                  email: { type: 'string', format: 'email', maxLength: 190 },
                  otp: { type: 'string', pattern: '^\\d{6}$' },
                  newPassword: { type: 'string', minLength: 8, maxLength: 72 },
                },
              },
            },
          },
        },
        responses: {
          200: {
            description: 'Password updated successfully.',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    success: { type: 'boolean', example: true },
                    message: { type: 'string' },
                  },
                },
              },
            },
          },
          400: { $ref: '#/components/responses/BadRequest' },
          429: { $ref: '#/components/responses/RateLimited' },
        },
      },
    },
    '/api/auth/me': {
      get: {
        tags: ['Authentication'],
        summary: 'Get authenticated candidate profile and recent sign-ins',
        description: 'Rate-limited by standardReadLimiter (120 requests / min per IP).',
        security: [{ BearerAuth: [] }],
        responses: {
          200: {
            description: 'Authenticated user session details.',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    success: { type: 'boolean', example: true },
                    data: {
                      type: 'object',
                      properties: {
                        user: { $ref: '#/components/schemas/UserProfile' },
                        activeTwinSlug: { type: 'string', nullable: true },
                        recentLogins: {
                          type: 'array',
                          items: { $ref: '#/components/schemas/LoginLogItem' },
                        },
                      },
                    },
                  },
                },
              },
            },
          },
          401: { $ref: '#/components/responses/Unauthorized' },
          429: { $ref: '#/components/responses/RateLimited' },
        },
      },
    },
    '/api/auth/avatar': {
      post: {
        tags: ['Authentication'],
        summary: 'Upload profile avatar image',
        description:
          'Rate-limited by updateTwinLimiter (30 requests / 15 min per IP). Accepts <= 2 MB JPEG, PNG, or WebP validated by MIME type and binary magic bytes prior to disk write.',
        security: [{ BearerAuth: [] }],
        requestBody: {
          required: true,
          content: {
            'multipart/form-data': {
              schema: {
                type: 'object',
                required: ['avatar'],
                properties: {
                  avatar: { type: 'string', format: 'binary' },
                },
              },
            },
          },
        },
        responses: {
          200: {
            description: 'Avatar updated cleanly.',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    success: { type: 'boolean', example: true },
                    message: { type: 'string' },
                    data: {
                      type: 'object',
                      properties: {
                        user: { $ref: '#/components/schemas/UserProfile' },
                      },
                    },
                  },
                },
              },
            },
          },
          400: { $ref: '#/components/responses/BadRequest' },
          401: { $ref: '#/components/responses/Unauthorized' },
          429: { $ref: '#/components/responses/RateLimited' },
        },
      },
      delete: {
        tags: ['Authentication'],
        summary: 'Remove profile avatar image',
        description: 'Rate-limited by updateTwinLimiter (30 requests / 15 min per IP).',
        security: [{ BearerAuth: [] }],
        responses: {
          200: {
            description: 'Avatar removed from user record and disk.',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    success: { type: 'boolean', example: true },
                    message: { type: 'string' },
                    data: {
                      type: 'object',
                      properties: {
                        user: { $ref: '#/components/schemas/UserProfile' },
                      },
                    },
                  },
                },
              },
            },
          },
          401: { $ref: '#/components/responses/Unauthorized' },
          429: { $ref: '#/components/responses/RateLimited' },
        },
      },
    },
    '/api/twins/create': {
      post: {
        tags: ['Digital Twins'],
        summary: 'Analyze resume PDF or DOCX and create or update a Digital Twin',
        description:
          'Rate-limited by createTwinLimiter (12 requests / 15 min per IP). Accepts <= 5 MB, <= 10-page text-based .pdf or .docx resume in field resumePdf (legacy .doc/.docm blocked) or candidate bio text. Enforces a 3-layer pipeline: (1) magic-byte, active-PDF, macro, XXE, and zip-bomb checks; (2) text sanitization, prompt-injection directive guard, and fast local non-resume rejection; (3) zero-extra-call Gemini responseSchema isResume gate before any DB write. Error codes include UNSUPPORTED_FORMAT, FILE_TOO_LARGE, SECURITY_REJECTED, ARCHIVE_LIMIT_EXCEEDED, ENCRYPTED_FILE, PAGE_LIMIT_EXCEEDED, NO_TEXT_CONTENT, PROMPT_INJECTION_DETECTED, NOT_A_RESUME, AI_TIMEOUT, AI_RATE_LIMITED, AI_UNAVAILABLE, and AI_PARSE_ERROR. Updating an existing resumeId requires owner BearerAuth or matching x-edit-token; unauthorized collisions fork a separate twin.',
        security: [{}, { BearerAuth: [] }, { EditTokenAuth: [] }],
        requestBody: {
          required: true,
          content: {
            'multipart/form-data': {
              schema: {
                type: 'object',
                required: ['name'],
                properties: {
                  name: { type: 'string', minLength: 1, maxLength: 120 },
                  tone: { $ref: '#/components/schemas/SpeakingTone' },
                  resumePdf: {
                    type: 'string',
                    format: 'binary',
                    description: 'Standard .pdf or .docx resume file (max 5 MB, max 10 pages for PDF). Legacy .doc and macro-enabled .docm files are rejected.',
                  },
                  resumeId: { type: 'string', maxLength: 120 },
                  bio: { type: 'string', maxLength: 15000 },
                },
              },
            },
          },
        },
        responses: {
          200: {
            description: 'Digital Twin synthesized and returned with 30-day editToken.',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    success: { type: 'boolean', example: true },
                    twin: { $ref: '#/components/schemas/TwinOwnerDossier' },
                    editToken: { type: 'string' },
                  },
                },
              },
            },
          },
          400: { $ref: '#/components/responses/BadRequest' },
          413: {
            description: 'Uploaded file exceeds the 5 MB limit (code: FILE_TOO_LARGE).',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorResponse' },
              },
            },
          },
          429: { $ref: '#/components/responses/RateLimited' },
          500: { $ref: '#/components/responses/InternalError' },
          502: {
            description: 'Upstream Gemini extraction failed to return valid JSON (code: AI_PARSE_ERROR).',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorResponse' },
              },
            },
          },
          503: {
            description: 'Upstream Gemini engine temporarily unavailable (code: AI_UNAVAILABLE).',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorResponse' },
              },
            },
          },
          504: {
            description: 'Upstream Gemini extraction timed out (code: AI_TIMEOUT).',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorResponse' },
              },
            },
          },
        },
      },
    },
    '/api/twins/my-twins': {
      get: {
        tags: ['Digital Twins'],
        summary: 'List authenticated candidate archived Digital Twins',
        description: 'Rate-limited by standardReadLimiter (120 requests / min per IP).',
        security: [{ BearerAuth: [] }],
        parameters: [
          {
            name: 'search',
            in: 'query',
            required: false,
            schema: { type: 'string', maxLength: 100 },
            description: 'Filter by name, title, slug, or tone.',
          },
          {
            name: 'tone',
            in: 'query',
            required: false,
            schema: { type: 'string', maxLength: 60 },
            description: 'Exact tone filter or ALL.',
          },
          {
            name: 'sort',
            in: 'query',
            required: false,
            schema: { type: 'string', enum: ['recent', 'oldest', 'name'], default: 'recent' },
          },
        ],
        responses: {
          200: {
            description: 'User twin archive and inquiry counters.',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    success: { type: 'boolean', example: true },
                    data: {
                      type: 'object',
                      properties: {
                        twins: {
                          type: 'array',
                          items: { $ref: '#/components/schemas/TwinArchiveItem' },
                        },
                        totalCount: { type: 'integer', example: 2 },
                      },
                    },
                  },
                },
              },
            },
          },
          401: { $ref: '#/components/responses/Unauthorized' },
          429: { $ref: '#/components/responses/RateLimited' },
        },
      },
    },
    '/api/twins/my-twins/{slug}/edit-token': {
      post: {
        tags: ['Digital Twins'],
        summary: 'Mint 30-day edit token for an owned Digital Twin',
        description: 'Rate-limited by updateTwinLimiter (30 requests / 15 min per IP).',
        security: [{ BearerAuth: [] }],
        parameters: [
          {
            name: 'slug',
            in: 'path',
            required: true,
            schema: { type: 'string', maxLength: 160 },
          },
        ],
        responses: {
          200: {
            description: 'Edit token issued alongside twin record.',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    success: { type: 'boolean', example: true },
                    data: {
                      type: 'object',
                      properties: {
                        twin: { $ref: '#/components/schemas/TwinOwnerDossier' },
                        editToken: { type: 'string' },
                      },
                    },
                  },
                },
              },
            },
          },
          401: { $ref: '#/components/responses/Unauthorized' },
          403: { $ref: '#/components/responses/Forbidden' },
          404: { $ref: '#/components/responses/NotFound' },
          429: { $ref: '#/components/responses/RateLimited' },
        },
      },
    },
    '/api/twins/my-twins/{slug}/status': {
      patch: {
        tags: ['Digital Twins'],
        summary: 'Pause or resume public link visibility for an owned Digital Twin',
        description: 'Rate-limited by updateTwinLimiter (30 requests / 15 min per IP).',
        security: [{ BearerAuth: [] }],
        parameters: [
          {
            name: 'slug',
            in: 'path',
            required: true,
            schema: { type: 'string', maxLength: 160 },
          },
        ],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/TwinStatusPayload' },
            },
          },
        },
        responses: {
          200: {
            description: 'Twin public link visibility updated and caches invalidated.',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    success: { type: 'boolean', example: true },
                    twin: { $ref: '#/components/schemas/TwinOwnerDossier' },
                  },
                },
              },
            },
          },
          400: { $ref: '#/components/responses/BadRequest' },
          401: { $ref: '#/components/responses/Unauthorized' },
          403: { $ref: '#/components/responses/Forbidden' },
          404: { $ref: '#/components/responses/NotFound' },
          429: { $ref: '#/components/responses/RateLimited' },
        },
      },
    },
    '/api/twins/my-twins/{slug}': {
      delete: {
        tags: ['Digital Twins'],
        summary: 'Delete an owned Digital Twin and its conversation logs',
        description: 'Rate-limited by updateTwinLimiter (30 requests / 15 min per IP).',
        security: [{ BearerAuth: [] }],
        parameters: [
          {
            name: 'slug',
            in: 'path',
            required: true,
            schema: { type: 'string', maxLength: 160 },
          },
        ],
        responses: {
          200: {
            description: 'Twin and associated conversations deleted transactionally.',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    success: { type: 'boolean', example: true },
                    message: { type: 'string' },
                    data: {
                      type: 'object',
                      properties: {
                        deletedSlug: { type: 'string' },
                        nextActiveTwinSlug: { type: 'string', nullable: true },
                      },
                    },
                  },
                },
              },
            },
          },
          401: { $ref: '#/components/responses/Unauthorized' },
          403: { $ref: '#/components/responses/Forbidden' },
          404: { $ref: '#/components/responses/NotFound' },
          429: { $ref: '#/components/responses/RateLimited' },
        },
      },
    },
    '/api/twins/{slug}': {
      get: {
        tags: ['Digital Twins'],
        summary: 'Fetch a Digital Twin dossier by publicSlug or resumeId',
        description:
          'Rate-limited by standardReadLimiter (120 requests / min per IP). Returns TwinPublicDossier (without email, phone, resumeId) for public requests, or TwinOwnerDossier when authorized via owner BearerAuth or matching EditTokenAuth.',
        security: [{}, { BearerAuth: [] }, { EditTokenAuth: [] }],
        parameters: [
          {
            name: 'slug',
            in: 'path',
            required: true,
            schema: { type: 'string', maxLength: 160 },
          },
        ],
        responses: {
          200: {
            description: 'Digital Twin dossier.',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    success: { type: 'boolean', example: true },
                    twin: {
                      oneOf: [
                        { $ref: '#/components/schemas/TwinPublicDossier' },
                        { $ref: '#/components/schemas/TwinOwnerDossier' },
                      ],
                    },
                  },
                },
              },
            },
          },
          400: { $ref: '#/components/responses/BadRequest' },
          403: { $ref: '#/components/responses/TwinPaused' },
          404: { $ref: '#/components/responses/NotFound' },
          429: { $ref: '#/components/responses/RateLimited' },
        },
      },
      patch: {
        tags: ['Digital Twins'],
        summary: 'Update Digital Twin bio, skills, title, tone, indexing, or public visibility status',
        description:
          'Rate-limited by updateTwinLimiter (30 requests / 15 min per IP). Protected by requireEditToken expecting Authorization: Bearer <editToken> with twin:edit scope.',
        security: [{ BearerAuth: [] }],
        parameters: [
          {
            name: 'slug',
            in: 'path',
            required: true,
            schema: { type: 'string', maxLength: 160 },
          },
        ],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/TwinUpdatePayload' },
            },
          },
        },
        responses: {
          200: {
            description: 'Twin updated cleanly and caches invalidated.',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    success: { type: 'boolean', example: true },
                    twin: { $ref: '#/components/schemas/TwinOwnerDossier' },
                  },
                },
              },
            },
          },
          400: { $ref: '#/components/responses/BadRequest' },
          401: { $ref: '#/components/responses/Unauthorized' },
          403: { $ref: '#/components/responses/Forbidden' },
          404: { $ref: '#/components/responses/NotFound' },
          429: { $ref: '#/components/responses/RateLimited' },
        },
      },
    },
    '/api/twins/{slug}/chat': {
      post: {
        tags: ['Public Chat & Analytics'],
        summary: 'Ask a resume-grounded STAR interview question',
        description:
          'Public zero-login recruiter Q&A route rate-limited by chatTwinLimiter (30 requests / 5 min per IP).',
        parameters: [
          {
            name: 'slug',
            in: 'path',
            required: true,
            schema: { type: 'string', maxLength: 160 },
          },
        ],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/ChatRequest' },
            },
          },
        },
        responses: {
          200: {
            description: 'First-person STAR reply generated and logged.',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ChatResponse' },
              },
            },
          },
          400: { $ref: '#/components/responses/BadRequest' },
          403: { $ref: '#/components/responses/TwinPaused' },
          404: { $ref: '#/components/responses/NotFound' },
          429: { $ref: '#/components/responses/RateLimited' },
          500: { $ref: '#/components/responses/InternalError' },
          503: {
            description: 'Upstream AI engine temporarily busy.',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorResponse' },
              },
            },
          },
          504: {
            description: 'Upstream AI generation timed out.',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorResponse' },
              },
            },
          },
        },
      },
    },
    '/api/twins/analytics/{resumeId}': {
      get: {
        tags: ['Public Chat & Analytics'],
        summary: 'Retrieve authorized recruiter conversation analytics',
        description:
          'Rate-limited by standardReadLimiter (120 requests / min per IP). Accepts resumeId or publicSlug and strictly requires matching owner BearerAuth or EditTokenAuth.',
        security: [{ BearerAuth: [] }, { EditTokenAuth: [] }],
        parameters: [
          {
            name: 'resumeId',
            in: 'path',
            required: true,
            schema: { type: 'string', maxLength: 160 },
          },
          {
            name: 'limit',
            in: 'query',
            required: false,
            schema: { type: 'integer', minimum: 1, maximum: 250, default: 100 },
          },
        ],
        responses: {
          200: {
            description: 'Ordered list of logged recruiter inquiries.',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    success: { type: 'boolean', example: true },
                    twinId: { type: 'integer', example: 7 },
                    resumeId: { type: 'string', example: '1733829104210-a91c3f' },
                    publicSlug: { type: 'string', example: 'aarav-mehta-9f1a2c' },
                    totalQueries: { type: 'integer', example: 14 },
                    analytics: {
                      type: 'array',
                      items: { $ref: '#/components/schemas/TwinConversationItem' },
                    },
                  },
                },
              },
            },
          },
          400: { $ref: '#/components/responses/BadRequest' },
          401: { $ref: '#/components/responses/Unauthorized' },
          403: { $ref: '#/components/responses/Forbidden' },
          404: { $ref: '#/components/responses/NotFound' },
          429: { $ref: '#/components/responses/RateLimited' },
        },
      },
    },
    '/.well-known/agent-card.json': {
      get: {
        tags: ['A2A Protocol'],
        summary: 'Retrieve platform directory signed A2A Agent Card',
        description:
          'Returns the ES256-signed platform directory Agent Card (alias: /.well-known/agent.json). Rate-limited by a2aDiscoveryLimiter (120 requests / min per IP).',
        responses: {
          200: {
            description: 'Signed platform directory Agent Card.',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/A2AAgentCard' },
              },
            },
          },
          429: { $ref: '#/components/responses/RateLimited' },
        },
      },
    },
    '/.well-known/jwks.json': {
      get: {
        tags: ['A2A Protocol'],
        summary: 'Retrieve public ES256 JWK Set',
        description:
          'Publishes the active EC P-256 public key (use: sig, alg: ES256) for detached JWS verification of Agent Cards.',
        responses: {
          200: {
            description: 'Public JSON Web Key Set.',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/A2AJwksResponse' },
              },
            },
          },
          429: { $ref: '#/components/responses/RateLimited' },
        },
      },
    },
    '/a2a/{slug}/.well-known/agent-card.json': {
      get: {
        tags: ['A2A Protocol'],
        summary: 'Retrieve per-twin signed A2A Agent Card',
        description:
          'Returns a PII-free, ES256-signed Agent Card advertising technical-interview, role-fit-evaluation, and credential-verification skills (alias: /a2a/{slug}/.well-known/agent.json). Rate-limited by a2aDiscoveryLimiter.',
        parameters: [
          {
            name: 'slug',
            in: 'path',
            required: true,
            schema: { type: 'string', pattern: '^[a-z0-9-]{1,120}$' },
            example: 'aniket-desai-09b2d4',
          },
        ],
        responses: {
          200: {
            description: 'Signed candidate Digital Twin Agent Card.',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/A2AAgentCard' },
              },
            },
          },
          400: { $ref: '#/components/responses/BadRequest' },
          403: { $ref: '#/components/responses/TwinPaused' },
          404: { $ref: '#/components/responses/NotFound' },
          429: { $ref: '#/components/responses/RateLimited' },
        },
      },
    },
    '/a2a': {
      post: {
        tags: ['A2A Protocol'],
        summary: 'Platform discovery JSON-RPC 2.0 endpoint',
        description:
          'Supports message/send and message/stream (SSE) for discovering active, indexable Digital Twin candidates (skillId: discover-candidates). Rate-limited by a2aRpcLimiter (30 requests / 5 min per IP returning JSON-RPC -32029). Unsupported HTTP methods return 405.',
        parameters: [
          {
            name: 'A2A-Version',
            in: 'header',
            required: false,
            schema: { type: 'string', example: '0.3.0' },
          },
        ],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/A2AJsonRpcRequest' },
            },
          },
        },
        responses: {
          200: {
            description:
              'JSON-RPC 2.0 result or error object for message/send, or text/event-stream frames (status-update, artifact-update) for message/stream.',
            content: {
              'application/json': {
                schema: {
                  oneOf: [
                    { $ref: '#/components/schemas/A2AJsonRpcSuccess' },
                    { $ref: '#/components/schemas/A2AJsonRpcError' },
                  ],
                },
              },
              'text/event-stream': {
                schema: { type: 'string' },
              },
            },
          },
          400: {
            description: 'Invalid JSON-RPC 2.0 request envelope (-32600).',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/A2AJsonRpcError' },
              },
            },
          },
          405: {
            description: 'Unsupported HTTP verb (-32000). Use POST.',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/A2AJsonRpcError' },
              },
            },
          },
          429: {
            description: 'A2A RPC rate limit exceeded (JSON-RPC code -32029).',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/A2AJsonRpcError' },
              },
            },
          },
        },
      },
    },
    '/a2a/{slug}': {
      post: {
        tags: ['A2A Protocol'],
        summary: 'Per-twin A2A JSON-RPC 2.0 execution and SSE streaming endpoint',
        description:
          'Supports message/send, message/stream (SSE), tasks/get, and tasks/cancel scoped strictly to the specified twin slug. Skills: credential-verification (deterministic), technical-interview (grounded Gemini), and role-fit-evaluation (structured JSON scorecard). Enforces shared 120 req / 24h quota across TwinConversation + A2ATask and a2aRpcLimiter (30 req / 5 min / IP). Key JSON-RPC error codes: -32001 (task or twin not found/paused), -32002 (task not cancelable in terminal state), -32029 (rate limit or daily quota exceeded).',
        parameters: [
          {
            name: 'slug',
            in: 'path',
            required: true,
            schema: { type: 'string', pattern: '^[a-z0-9-]{1,120}$' },
            example: 'aniket-desai-09b2d4',
          },
          {
            name: 'A2A-Version',
            in: 'header',
            required: false,
            schema: { type: 'string', example: '0.3.0' },
          },
        ],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/A2AJsonRpcRequest' },
            },
          },
        },
        responses: {
          200: {
            description:
              'JSON-RPC 2.0 task result or protocol error (-32001, -32002, -32601, -32602, -32603), or progressive text/event-stream frames (submitted, working, artifact-update, completed/failed) for message/stream.',
            content: {
              'application/json': {
                schema: {
                  oneOf: [
                    { $ref: '#/components/schemas/A2AJsonRpcSuccess' },
                    { $ref: '#/components/schemas/A2AJsonRpcError' },
                  ],
                },
              },
              'text/event-stream': {
                schema: { type: 'string' },
              },
            },
          },
          400: {
            description: 'Invalid JSON-RPC 2.0 request envelope (-32600).',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/A2AJsonRpcError' },
              },
            },
          },
          405: {
            description: 'Unsupported HTTP verb (-32000). Use POST.',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/A2AJsonRpcError' },
              },
            },
          },
          429: {
            description: 'A2A RPC rate limit or shared 24h per-twin quota exceeded (JSON-RPC code -32029).',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/A2AJsonRpcError' },
              },
            },
          },
        },
      },
    },
    '/api/twins/{slug}/voice-status': {
      get: {
        tags: ['Real-Time Voice'],
        summary: 'Check real-time voice readiness for a Digital Twin',
        description:
          'Returns whether server-side Gemini Live voice is configured, whether the specified twin link is active, the maximum session duration in seconds, and the tone-matched prebuilt voice name. Live audio streams over the separate WebSocket upgrade gateway at /ws/voice/{slug} (optional ?visitorName=... query parameter).',
        parameters: [
          {
            name: 'slug',
            in: 'path',
            required: true,
            schema: { type: 'string', pattern: '^[a-z0-9-]{1,120}$' },
            example: 'aarav-mehta-eaa2a5',
          },
        ],
        responses: {
          200: {
            description: 'Voice availability metadata for the specified Digital Twin.',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  required: ['enabled', 'active', 'maxDurationSeconds', 'voiceName'],
                  properties: {
                    enabled: { type: 'boolean', example: true },
                    active: { type: 'boolean', example: true },
                    maxDurationSeconds: { type: 'integer', minimum: 30, example: 300 },
                    voiceName: { type: 'string', example: 'Fenrir' },
                  },
                },
              },
            },
          },
          404: { $ref: '#/components/responses/NotFound' },
          429: { $ref: '#/components/responses/RateLimited' },
        },
      },
    },
    '/api/twins/{slug}/a2a-tasks': {
      get: {
        tags: ['A2A Protocol'],
        summary: 'Retrieve recent A2A task telemetry for a twin owner',
        description:
          'Returns the latest 25 persisted A2ATasks rows strictly scoped to the specified Digital Twin slug. Requires matching authenticated owner session (HttpOnly cookie / BearerAuth) or valid EditTokenAuth (x-edit-token). Rate-limited by standardReadLimiter (120 requests / min per IP).',
        security: [{ BearerAuth: [] }, { EditTokenAuth: [] }],
        parameters: [
          {
            name: 'slug',
            in: 'path',
            required: true,
            schema: { type: 'string', maxLength: 160 },
            example: 'aniket-desai-09b2d4',
          },
        ],
        responses: {
          200: {
            description: 'Latest 25 A2A tasks for the authorized twin.',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  required: ['success', 'tasks'],
                  properties: {
                    success: { type: 'boolean', example: true },
                    tasks: {
                      type: 'array',
                      items: { $ref: '#/components/schemas/A2ATaskSummary' },
                    },
                  },
                },
              },
            },
          },
          401: { $ref: '#/components/responses/Unauthorized' },
          403: { $ref: '#/components/responses/Forbidden' },
          404: { $ref: '#/components/responses/NotFound' },
          429: { $ref: '#/components/responses/RateLimited' },
        },
      },
    },
  },
};

module.exports = openApiSpec;
