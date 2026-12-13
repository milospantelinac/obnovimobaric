import { runWithDatabase } from './prisma-cli.js';
import { insertReferenceData } from './reference-data.js';

await runWithDatabase(async (prisma) => {
  const { initiativeCreated, categoriesCreated } = await insertReferenceData(prisma);
  console.log(
    `Reference data: initiative ${initiativeCreated ? 'created' : 'already there'}, ` +
      `${categoriesCreated} categories added.`,
  );
});
