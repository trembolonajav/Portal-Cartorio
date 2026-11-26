import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import PreCadastroDialog from './PreCadastroDialog';

const mock = vi.hoisted(() => ({ createUnregisteredStockItem: vi.fn(), uploadUnregisteredStockItemPhoto: vi.fn() }));
vi.mock('@/lib/inventory-api', async importOriginal => {
  const original = await importOriginal<typeof import('@/lib/inventory-api')>();
  return { ...original, inventoryApi: { ...original.inventoryApi, ...mock } };
});

beforeEach(() => {
  Object.values(mock).forEach(fn => fn.mockReset());
  URL.createObjectURL = vi.fn(() => 'blob:foto');
  mock.createUnregisteredStockItem.mockResolvedValue({ id: 9, provisionalCode: 'PEND-00009' });
  mock.uploadUnregisteredStockItemPhoto.mockResolvedValue({});
});
afterEach(cleanup);

const fill = () => {
  fireEvent.change(screen.getByPlaceholderText('Mobiliário'), { target: { value: 'Mobiliario' } });
  fireEvent.change(screen.getByPlaceholderText('Banco de espera 3 lugares'), { target: { value: 'Banco de espera 3 lugares' } });
  fireEvent.change(screen.getByPlaceholderText(/Deixe em branco/), { target: { value: ' 1890 ' } });
  fireEvent.change(screen.getByPlaceholderText(/todas as teclas funcionam/), { target: { value: 'Sem avarias' } });
  const input = screen.getByRole('dialog').querySelector('input[type="file"]') as HTMLInputElement;
  fireEvent.change(input, { target: { files: [new File(['x'], 'banco.jpg', { type: 'image/jpeg' })] } });
  fireEvent.click(screen.getByRole('button', { name: /Salvar pendente/ }));
};

it('pré-cadastro de uso do departamento envia o departamento e a plaqueta, sem estação', async () => {
  render(<PreCadastroDialog open onClose={() => {}} department={{ id: '2', name: 'Reconhecimento de Firma' }} />);
  expect(screen.getByText(/uso do próprio departamento/)).toBeInTheDocument();
  fill();
  await waitFor(() => expect(mock.createUnregisteredStockItem).toHaveBeenCalledTimes(1));
  expect(mock.createUnregisteredStockItem.mock.calls[0][0]).toMatchObject({ spaceId: 2, stationId: undefined, tagNumber: '1890', type: 'Mobiliario' });
  await waitFor(() => expect(mock.uploadUnregisteredStockItemPhoto).toHaveBeenCalledWith(9, expect.any(File)));
});

it('pré-cadastro feito numa estação envia a estação', async () => {
  render(<PreCadastroDialog open onClose={() => {}} station={{ id: '40', code: 'PNL-REC' }} />);
  fill();
  await waitFor(() => expect(mock.createUnregisteredStockItem).toHaveBeenCalledTimes(1));
  expect(mock.createUnregisteredStockItem.mock.calls[0][0]).toMatchObject({ stationId: 40, spaceId: undefined });
});
