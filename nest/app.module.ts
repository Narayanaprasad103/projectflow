import { Module } from "@nestjs/common";
import { ServeStaticModule } from "@nestjs/serve-static";
import { join } from "node:path";
import { HealthController } from "./health.controller";
import { SpaController } from "./spa.controller";

@Module({
  imports: [
    ServeStaticModule.forRoot({
      rootPath: join(process.cwd(), "dist"),
      exclude: ["/api*"],
      serveStaticOptions: {
        index: false,
      },
    }),
  ],
  controllers: [HealthController, SpaController],
})
export class AppModule {}
