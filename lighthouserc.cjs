// Lighthouse, solo en la CI y sobre la web construida con el contenido de prueba.
module.exports = {
  ci: {
    collect: {
      staticDistDir: './dist',
      url: ['/', '/proyectos/', '/proyectos/estudio/', '/el-club/', '/unirme/'],
      numberOfRuns: 5, // Una corrida varía mucho en una máquina compartida: se usa la mediana.
    },
    assert: {
      assertions: {
        'categories:performance': ['error', { minScore: 0.95, aggregationMethod: 'median' }],
        'categories:accessibility': ['error', { minScore: 0.95, aggregationMethod: 'median' }],
        'cumulative-layout-shift': ['error', { maxNumericValue: 0.05, aggregationMethod: 'median' }],
        'categories:best-practices': ['warn', { minScore: 0.95 }],
      },
    },
    // Los informes quedan en la CI: no se suben a un servicio público.
    upload: { target: 'filesystem', outputDir: './.lighthouseci/informes' },
  },
};
