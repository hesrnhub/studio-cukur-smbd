import swaggerJsdoc from 'swagger-jsdoc';

const options: swaggerJsdoc.Options = {
    definition: {
        openapi: '3.0.0',
        info: { title: 'RSI Booking API', version: '1.0.0' },
        components: {
            securitySchemes: {
                bearerAuth: { type: 'apiKey', in: 'cookie', name: 'rsi_session', description: 'Cookie sesi, terpasang otomatis setelah login' },
            },
        },
    },
    apis: ['./src/routes/*.ts'],
};

export default swaggerJsdoc(options);