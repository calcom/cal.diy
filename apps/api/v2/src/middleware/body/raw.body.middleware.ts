import type { NestMiddleware } from "@nestjs/common";
import { Injectable } from "@nestjs/common";
import { raw } from "body-parser";
import type { NextFunction, Request, Response } from "express";

@Injectable()
export class RawBodyMiddleware implements NestMiddleware {
  use(req: Request, res: Response, next: NextFunction): void {
    raw({ type: "*/*" })(req, res, next);
  }
}
