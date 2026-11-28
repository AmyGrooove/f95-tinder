import { ConsoleLogger, Injectable } from "@nestjs/common"
import { InfrastructureConfigService } from "@infrastructure/config/services/configService"
import { isUndefined } from "@shared/functions/checks/isUndefined"
import { isNil } from "@shared/functions/checks/isNil"
import { isString } from "@shared/functions/checks/isString"
import { requestContext } from "@shared/functions/context/requestContext"

import { normalizeError } from "../functions/normalizeError"
import { redactLogValue } from "../functions/redactLogValue"
import type { ILoggerMetadata } from "../types/ILoggerMetadata"
import type { ILogRecord } from "../types/ILogRecord"
import type { TLogLevel } from "../types/TLogLevel"
import { DICTIONARY } from "@shared/static/DICTIONARY"

@Injectable()
class LoggerService {
  private readonly consoleLogger = new ConsoleLogger({ structuredParams: true })

  constructor(
    private readonly infrastructureConfigService: InfrastructureConfigService,
  ) {}

  info(message: string, metadata?: ILoggerMetadata) {
    this.write("info", message, undefined, metadata)
  }

  warn(message: string, metadata?: ILoggerMetadata) {
    this.write("warn", message, undefined, metadata)
  }

  error(message: string, error?: unknown, metadata?: ILoggerMetadata) {
    this.write("error", message, error, metadata)
  }

  private write(
    level: TLogLevel,
    message: string,
    error: unknown,
    metadata?: ILoggerMetadata,
  ) {
    const { context, data, jobId, requestId } = metadata ?? {}
    const currentRequest = requestContext.getAll()
    const {
      requestId: currentRequestId,
      method,
      path,
      ...additionalContext
    } = currentRequest ?? {}

    const details = {
      requestId: currentRequestId ?? requestId,
      method: isString(method) ? method : undefined,
      path: isString(path) ? path : undefined,
      requestContext:
        Object.keys(additionalContext).length > 0
          ? additionalContext
          : undefined,
      jobId,
      metadata: data,
      error: isNil(error) ? undefined : normalizeError(error),
    }

    let output: string

    try {
      const { name, environment } = this.infrastructureConfigService.app

      if (environment === "development") {
        const consoleLevel = level === "info" ? "log" : level
        const params = Object.entries(details).filter((entry) => {
          const [, value] = entry

          return !isUndefined(value)
        })
        const consoleParams =
          params.length > 0 ? [redactLogValue(Object.fromEntries(params))] : []

        this.consoleLogger[consoleLevel](
          message,
          ...consoleParams,
          context ?? LoggerService.name,
        )

        return
      }

      const record: ILogRecord = {
        _timestamp: new Date().toISOString(),
        level,
        service: name,
        environment: environment ?? "",
        message,
        context,
        ...details,
      }

      output = JSON.stringify(redactLogValue(record))
    } catch {
      process.stderr.write(DICTIONARY.logger.serializationFailedRecord)

      return
    }

    if (level === "error") {
      process.stderr.write(`${output}\n`)

      return
    }

    process.stdout.write(`${output}\n`)
  }
}

export { LoggerService }
