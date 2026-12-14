import path from 'node:path';
import { fileURLToPath } from 'node:url';
import HtmlWebpackPlugin from 'html-webpack-plugin';

const directory = path.dirname(fileURLToPath(import.meta.url));

export default {
  mode: 'development',
  devtool: 'inline-source-map',
  entry: path.resolve(directory, 'tests/fixtures/index.tsx'),
  output: {
    filename: 'fixture.js',
    path: path.resolve(directory, 'test-results/fixture'),
  },
  resolve: {
    extensions: ['.ts', '.tsx', '.js'],
    extensionAlias: { '.js': ['.ts', '.tsx', '.js'] },
  },
  module: {
    rules: [{
      test: /\.tsx?$/,
      loader: 'ts-loader',
      options: {
        configFile: path.resolve(directory, 'tsconfig.test.json'),
        transpileOnly: true,
        compilerOptions: { noEmit: false },
      },
    }],
  },
  plugins: [new HtmlWebpackPlugin({
    templateContent: '<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Modal browser tests</title></head><body><div id="root"></div></body></html>',
  })],
  devServer: {
    hot: false,
    liveReload: false,
    static: false,
    client: false,
  },
};
