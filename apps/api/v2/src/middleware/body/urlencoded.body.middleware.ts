import type { NestMiddleware } from "@nestjs/common";
import { Injectable } from "@nestjs/common";
import { urlencoded } from "body-parser";
import type { NextFunction, Request, Response } from "express";

@Injectable()
export class UrlencodedBodyMiddleware implements NestMiddleware {
  use(req: Request, res: Response, next: NextFunction): void {
    urlencoded({ extended: true })(req, res, next);
  }
}
