import "dotenv/config";
import "reflect-metadata";
import { NestFactory } from "@nestjs/core";
import { AppModule } from "./app.module";

async function bootstrap() {
  process.env.NEST_BOOTSTRAP = "1";

  const legacy = await import("../server/index");
  await legacy.initializeApiData();

  const nest = await NestFactory.create(AppModule, { cors: true });
  nest.use("/api", legacy.app);

  const port = Number(process.env.PORT ?? 4000);
  await nest.listen(port);
  console.log(`Server running at http://localhost:${port}`);
  console.log(`API mounted at http://localhost:${port}/api`);
}

if (process.env.NODE_ENV !== "test") {
  bootstrap().catch((error) => {
    console.error("Failed to start Nest app", error);
    process.exit(1);
  });
}
