import type { NestMiddleware } from "@nestjs/common";
import { Injectable } from "@nestjs/common";
import { json } from "body-parser";
import type { NextFunction, Request, Response } from "express";

@Injectable()
export class JsonBodyMiddleware implements NestMiddleware {
  use(req: Request, res: Response, next: NextFunction): void {
    json()(req, res, next);
  }
}
