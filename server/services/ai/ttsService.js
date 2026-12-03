import { logger } from '../../utils/logger.js';

export class TTSService {
  /**
   * Converte texto em áudio Base64 usando OpenAI TTS (oficial) ou ElevenLabs (oficial).
   * Substitui a antiga API não oficial google-tts-api.
   * @param {string} text O texto a ser falado
   * @param {string} lang Idioma (padrão: 'pt-BR')
   * @returns {Promise<string>} Base64 data URI do áudio MP3
   */
  static async generateAudioBase64(text, lang = 'pt-BR') {
    const cleanText = String(text || '').trim();
    if (!cleanText) {
      throw new Error('Texto vazio para geração de áudio TTS.');
    }

    // 1. OpenAI TTS (oficial)
    if (process.env.OPENAI_API_KEY) {
      const response = await fetch('https://api.openai.com/v1/audio/speech', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: process.env.OPENAI_TTS_MODEL || 'tts-1',
          voice: process.env.OPENAI_TTS_VOICE || 'alloy',
          input: cleanText,
          response_format: 'mp3',
        }),
        signal: AbortSignal.timeout(20000),
      });

      if (!response.ok) {
        const detail = await response.text().catch(() => '');
        logger.error('[TTSService] Erro OpenAI TTS', { status: response.status, detail });
        throw new Error(`OpenAI TTS retornou HTTP ${response.status}`);
      }

      const buf = Buffer.from(await response.arrayBuffer());
      return `data:audio/mp3;base64,${buf.toString('base64')}`;
    }

    // 2. ElevenLabs TTS (oficial)
    if (process.env.ELEVENLABS_API_KEY) {
      const voiceId = process.env.ELEVENLABS_VOICE_ID || '21m00Tcm4TlvDq8ikWAM';
      const response = await fetch(
        `https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(voiceId)}`,
        {
          method: 'POST',
          headers: {
            'xi-api-key': process.env.ELEVENLABS_API_KEY,
            'Content-Type': 'application/json',
            Accept: 'audio/mpeg',
          },
          body: JSON.stringify({
            text: cleanText,
            model_id: 'eleven_multilingual_v2',
          }),
          signal: AbortSignal.timeout(20000),
        }
      );

      if (!response.ok) {
        const detail = await response.text().catch(() => '');
        logger.error('[TTSService] Erro ElevenLabs TTS', { status: response.status, detail });
        throw new Error(`ElevenLabs TTS retornou HTTP ${response.status}`);
      }

      const buf = Buffer.from(await response.arrayBuffer());
      return `data:audio/mp3;base64,${buf.toString('base64')}`;
    }

    throw new Error(
      `TTS não configurado (${lang}): defina OPENAI_API_KEY ou ELEVENLABS_API_KEY.`
    );
  }
}
