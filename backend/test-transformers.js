import { pipeline } from '@xenova/transformers';

async function test() {
  const extractor = await pipeline('feature-extraction', 'Xenova/all-MiniLM-L6-v2', {
    quantized: true,
  });
  const output = await extractor('Hello world', { pooling: 'mean', normalize: true });
  console.log(output.data.length);
}
test();
