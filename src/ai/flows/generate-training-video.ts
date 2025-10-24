'use server';
/**
 * @fileOverview Generates a training video using an AI model.
 *
 * - generateTrainingVideo - A function that handles the video generation process.
 */

import {ai} from '@/ai/genkit';
import {z} from 'genkit';
import { googleAI } from '@genkit-ai/googleai';

const GenerateVideoInputSchema = z.string();
const GenerateVideoOutputSchema = z.object({
  videoUrl: z.string().optional(),
});

export async function generateTrainingVideo(
  prompt: z.infer<typeof GenerateVideoInputSchema>
): Promise<z.infer<typeof GenerateVideoOutputSchema>> {
  return generateTrainingVideoFlow(prompt);
}

const generateTrainingVideoFlow = ai.defineFlow(
  {
    name: 'generateTrainingVideoFlow',
    inputSchema: GenerateVideoInputSchema,
    outputSchema: GenerateVideoOutputSchema,
  },
  async (prompt) => {
    console.log('Starting video generation with prompt:', prompt);

    let { operation } = await ai.generate({
        model: googleAI.model('veo-2.0-generate-001'),
        prompt: `Create a short training video for construction workers. Topic: ${prompt}. The video should be clear, concise, and focused on safety and best practices. No text overlays needed. Realistic style.`,
        config: {
          durationSeconds: 8, // Set a reasonable duration
          aspectRatio: '16:9',
        },
    });

    if (!operation) {
        throw new Error('Video generation operation did not start.');
    }

    console.log('Video generation started. Operation:', operation.name);
    
    // Polling the operation status
    while (!operation.done) {
        console.log('Checking operation status...');
        await new Promise(resolve => setTimeout(resolve, 10000)); // Wait for 10 seconds before checking again
        operation = await ai.checkOperation(operation);
        console.log('Operation status:', operation.done ? 'Done' : 'In progress');
    }
    
    if (operation.error) {
        console.error('Video generation failed:', operation.error);
        throw new Error(`Failed to generate video: ${operation.error.message}`);
    }

    const video = operation.output?.message?.content.find(p => !!p.media);
    
    if (!video || !video.media?.url) {
        console.error('No video media found in operation output.');
        return { videoUrl: undefined };
    }
    
    console.log('Video generated successfully.');
    // The content type is video/mp4, but may not be populated in the response.
    // The URL is a signed URL that requires the API Key to be appended.
    const url = `${video.media.url}&key=${process.env.GEMINI_API_KEY}`;
    
    return { videoUrl: url };
  }
);
