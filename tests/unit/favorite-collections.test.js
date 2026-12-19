import test from 'node:test';
import assert from 'node:assert/strict';
import { FavoriteCollectionModel } from '../../src/models/FavoriteCollectionModel.js';

test('favorite collections create, rename and reject duplicate names', () => {
  const model = new FavoriteCollectionModel();
  const collection = model.create({ name: 'Fórmulas escolares', description: 'Álgebra y geometría', color: '#123abc' });
  assert.equal(collection.name, 'Fórmulas escolares');
  assert.equal(model.update(collection.id, { name: 'Estudios' }).name, 'Estudios');
  assert.throws(() => model.create({ name: 'estudios' }), /Ya existe una colección/);
  assert.throws(() => model.update(collection.id, { name: '   ' }), /no puede estar vacío/);
});

test('collections manage unique favorites and clean deleted favorite references', () => {
  const model = new FavoriteCollectionModel([{ id: 'c1111111-1111-4111-8111-111111111111', name: 'Frecuentes', favoriteIds: ['f1111111-1111-4111-8111-111111111111'] }]);
  model.addFavorites('c1111111-1111-4111-8111-111111111111', ['f1111111-1111-4111-8111-111111111111', 'f2222222-2222-4222-8222-222222222222', 'f2222222-2222-4222-8222-222222222222']);
  assert.deepEqual(model.collections[0].favoriteIds, ['f1111111-1111-4111-8111-111111111111', 'f2222222-2222-4222-8222-222222222222']);
  model.removeFavorites('c1111111-1111-4111-8111-111111111111', ['f1111111-1111-4111-8111-111111111111']);
  assert.deepEqual(model.collections[0].favoriteIds, ['f2222222-2222-4222-8222-222222222222']);
  model.addFavorites('c1111111-1111-4111-8111-111111111111', ['f1111111-1111-4111-8111-111111111111']);
  model.removeFavoriteReferences(['f1111111-1111-4111-8111-111111111111']);
  assert.deepEqual(model.collections[0].favoriteIds, ['f2222222-2222-4222-8222-222222222222']);
});

test('duplicating a collection makes an independent copy including its favorite references', () => {
  const model = new FavoriteCollectionModel([{ id: 'c1111111-1111-4111-8111-111111111111', name: 'Compras', description: 'Revisar precios', color: '#123456', favoriteIds: ['f1111111-1111-4111-8111-111111111111', 'f2222222-2222-4222-8222-222222222222'] }]);
  const copy = model.duplicate('c1111111-1111-4111-8111-111111111111');
  assert.notEqual(copy.id, 'c1111111-1111-4111-8111-111111111111');
  assert.deepEqual(copy.favoriteIds, ['f1111111-1111-4111-8111-111111111111', 'f2222222-2222-4222-8222-222222222222']);
  model.removeFavorites('c1111111-1111-4111-8111-111111111111', ['f1111111-1111-4111-8111-111111111111']);
  assert.deepEqual(copy.favoriteIds, ['f1111111-1111-4111-8111-111111111111', 'f2222222-2222-4222-8222-222222222222']);
});

test('collection limits, color validation and load normalization are defensive', () => {
  const model = new FavoriteCollectionModel([{ name: '', favoriteIds: ['x'] }, { id: 'c2', name: 'Valid', color: 'red' }]);
  assert.equal(model.collections.length, 1);
  assert.equal(model.collections[0].color, '#64748b');
  assert.throws(() => model.addFavorites('missing', ['x']), /colección válida/);
});

test('collection ids and favorite references are UUID-normalized before cloud synchronization', () => {
  const model = new FavoriteCollectionModel([{ id: 'not-a-uuid', name: 'Imported', favoriteIds: ['bad-id', 'f1111111-1111-4111-8111-111111111111'] }]);
  assert.match(model.collections[0].id, /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i);
  assert.deepEqual(model.collections[0].favoriteIds, ['f1111111-1111-4111-8111-111111111111']);
});
