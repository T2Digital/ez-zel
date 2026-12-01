import type { Express, Request, Response } from "express";
import { z } from "zod";
import { requireAdminOrBrandOwner } from "../services/tenantAccessAuth";
import {
  T2OS_BUSINESS_TOOLS,
  listBusinessTools,
  executeBusinessTool,
  type T2OSBusinessToolContext,
} from "../services/t2osToolRegistry";

export function registerMcpGatewayRoutes(
  app: Express,
  deps: { getUnifiedGrowthBrands: () => any[] }
) {
  app.get("/api/mcp/tools", requireAdminOrBrandOwner, (_req: Request, res: Response) => {
    res.json({
      ok: true,
      server: "t2os-business-core",
      version: "1.0.0",
      tools: listBusinessTools(),
    });
  });

  app.post("/api/mcp/execute", requireAdminOrBrandOwner, async (req: Request, res: Response) => {
    try {
      const toolName = String(req.body?.tool || req.body?.name || "").trim();
      const args = (req.body?.arguments || req.body?.args || {}) as Record<string, any>;
      if (!toolName) {
        return res.status(400).json({ ok: false, error: "tool name is required" });
      }
      const access = (req as any).t2Auth || { ok: false };
      const ctx: T2OSBusinessToolContext = {
        access,
        getUnifiedGrowthBrands: deps.getUnifiedGrowthBrands,
      };
      const data = await executeBusinessTool(toolName, args, ctx);
      return res.json({ ok: true, tool: toolName, result: data });
    } catch (err: any) {
      const status = Number(err?.statusCode || 500);
      return res.status(status).json({
        ok: false,
        error: err?.message || "Tool execution failed",
      });
    }
  });

  app.all("/api/mcp", requireAdminOrBrandOwner, async (req: Request, res: Response) => {
    try {
      const { McpServer } = await import("@modelcontextprotocol/sdk/server/mcp.js");
      const { StreamableHTTPServerTransport } = await import(
        "@modelcontextprotocol/sdk/server/streamableHttp.js"
      );

      const access = (req as any).t2Auth || { ok: false };
      const ctx: T2OSBusinessToolContext = {
        access,
        getUnifiedGrowthBrands: deps.getUnifiedGrowthBrands,
      };

      const mcpServer = new McpServer({
        name: "t2os-business-core",
        version: "1.0.0",
      });

      for (const tool of T2OS_BUSINESS_TOOLS) {
        mcpServer.registerTool(
          tool.name,
          {
            title: tool.title,
            description: tool.description,
            inputSchema: z.object(tool.inputShape),
          },
          async (args: Record<string, any>) => {
            try {
              const result = await executeBusinessTool(tool.name, args || {}, ctx);
              return {
                content: [
                  {
                    type: "text" as const,
                    text: JSON.stringify(result, null, 2),
                  },
                ],
                structuredContent:
                  result && typeof result === "object" ? result : { value: result },
              };
            } catch (err: any) {
              return {
                isError: true,
                content: [
                  {
                    type: "text" as const,
                    text: JSON.stringify({
                      ok: false,
                      error: err?.message || "Tool execution failed",
                    }),
                  },
                ],
              };
            }
          }
        );
      }

      const transport = new StreamableHTTPServerTransport({
        sessionIdGenerator: undefined,
      });

      res.on("close", () => {
        transport.close().catch(() => {});
        mcpServer.close().catch(() => {});
      });

      await mcpServer.connect(transport);
      await transport.handleRequest(req, res, req.body);
    } catch (err: any) {
      console.error("[MCP Gateway Error]:", err?.message || err);
      if (!res.headersSent) {
        res.status(500).json({
          jsonrpc: "2.0",
          error: { code: -32603, message: err?.message || "Internal MCP server error" },
          id: null,
        });
      }
    }
  });
}
