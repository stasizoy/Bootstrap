async function request(method, url, body) {
  const opts = { method, headers: {} };
  if (body !== undefined) {
    opts.headers['Content-Type'] = 'application/json';
    opts.body = JSON.stringify(body);
  }
  const res = await fetch(url, opts);
  if (res.status === 204) return null;
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    const err = new Error((data && data.error) || `HTTP ${res.status}`);
    err.status = res.status;
    err.data = data;
    throw err;
  }
  return data;
}

export const api = {
  // boards
  listBoards: () => request('GET', '/api/boards'),
  getBoard: (id) => request('GET', `/api/boards/${id}`),
  createBoard: (data) => request('POST', '/api/boards', data),
  updateBoard: (id, data) => request('PUT', `/api/boards/${id}`, data),
  deleteBoard: (id) => request('DELETE', `/api/boards/${id}`),

  addBoardMovement: (boardId, data) => request('POST', `/api/boards/${boardId}/movements`, data),
  updateBoardMovement: (id, data) => request('PUT', `/api/boards/movements/${id}`, data),
  deleteBoardMovement: (id) => request('DELETE', `/api/boards/movements/${id}`),

  addBomItem: (boardId, data) => request('POST', `/api/boards/${boardId}/bom`, data),
  updateBomItem: (id, data) => request('PUT', `/api/boards/bom/${id}`, data),
  deleteBomItem: (id) => request('DELETE', `/api/boards/bom/${id}`),

  // projects
  listProjects: () => request('GET', '/api/projects'),
  createProject: (data) => request('POST', '/api/projects', data),
  deleteProject: (id) => request('DELETE', `/api/projects/${id}`),
  addProduct: (projectId, data) => request('POST', `/api/projects/${projectId}/products`, data),
  deleteProduct: (id) => request('DELETE', `/api/projects/products/${id}`),
  addProductBoard: (productId, data) => request('POST', `/api/projects/products/${productId}/boards`, data),
  updateProductBoard: (id, data) => request('PUT', `/api/projects/product-boards/${id}`, data),
  deleteProductBoard: (id) => request('DELETE', `/api/projects/product-boards/${id}`),

  // components
  searchComponents: (q) => request('GET', `/api/components?q=${encodeURIComponent(q || '')}`),
  getComponent: (id) => request('GET', `/api/components/${id}`),
  createComponent: (data) => request('POST', '/api/components', data),
  updateComponent: (id, data) => request('PUT', `/api/components/${id}`, data),
  deleteComponent: (id) => request('DELETE', `/api/components/${id}`),

  // component movements
  listComponentMovements: () => request('GET', '/api/component-movements'),
  addComponentMovement: (data) => request('POST', '/api/component-movements', data),
  updateComponentMovement: (id, data) => request('PUT', `/api/component-movements/${id}`, data),
  deleteComponentMovement: (id) => request('DELETE', `/api/component-movements/${id}`),

  // locations
  listLocations: () => request('GET', '/api/locations'),
  addLocation: (name) => request('POST', '/api/locations', { name }),
};
