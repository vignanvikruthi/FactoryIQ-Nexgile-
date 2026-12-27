import React, { useEffect, useState, useCallback } from 'react';
import { Plus, Package, Truck, AlertTriangle, Building2, Star } from 'lucide-react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import {
  PageHeader, Card, StatCard, Badge, Button, Modal, Input, Select, LoadingState, ErrorState,
} from '../components/UI';

const PO_STATUSES = ['Draft', 'Issued', 'In Transit', 'Customs', 'Received', 'Delayed'];

export default function SupplyChainPage() {
  const { isInternal } = useAuth();
  const toast = useToast();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [tab, setTab] = useState('inventory');

  const [poModal, setPoModal] = useState(false);
  const [invModal, setInvModal] = useState(false);
  const [poForm, setPoForm] = useState({
    supplier_id: '', customer_org: 'AeroVolt Robotics', item_summary: '',
    total_usd: 12000, eta_date: '2027-01-20', carrier: 'DHL Express', status: 'Issued',
  });
  const [invForm, setInvForm] = useState({
    sku: '', name: '', category: 'Semiconductors', on_hand_qty: 500,
    reorder_point: 300, safety_stock: 150, unit_cost_usd: 10, unit: 'pcs',
  });

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api('/supply-chain');
      setData(res);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const submitPO = async (e) => {
    e.preventDefault();
    try {
      await api('/supply-chain/purchase-orders', { method: 'POST', body: poForm });
      toast.success('Purchase order created');
      setPoModal(false);
      load();
    } catch (err) { toast.error(err.message); }
  };

  const submitInv = async (e) => {
    e.preventDefault();
    try {
      await api('/supply-chain/inventory', { method: 'POST', body: invForm });
      toast.success('Inventory SKU added');
      setInvModal(false);
      load();
    } catch (err) { toast.error(err.message); }
  };

  const updatePoStatus = async (po, status) => {
    try {
      await api(`/supply-chain/purchase-orders/${po.id}`, { method: 'PUT', body: { status } });
      toast.success(`${po.po_number} updated to ${status}`);
      load();
    } catch (err) { toast.error(err.message); }
  };

  if (loading) return <LoadingState message="Loading supply chain & inventory..." />;
  if (error) return <ErrorState message={error} onRetry={load} />;

  const { summary, inventory, suppliers, purchase_orders } = data;

  return (
    <div className="space-y-5">
      <PageHeader
        title="Supply Chain & Materials"
        subtitle="Inventory stock health, approved suppliers, purchase orders, and shipment tracking"
        actions={
          isInternal && (
            <>
              <Button variant="secondary" onClick={() => setInvModal(true)}>
                <Package className="w-4 h-4" /> Add SKU
              </Button>
              <Button onClick={() => setPoModal(true)}>
                <Plus className="w-4 h-4" /> Issue Purchase Order
              </Button>
            </>
          )
        }
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Inventory Value" value={`$${(summary.total_inventory_value / 1000).toFixed(1)}k`} icon={Package} tone="blue" />
        <StatCard label="Critical / Low SKUs" value={summary.critical_items + summary.low_stock_items} subtext={`${summary.critical_items} critical`} icon={AlertTriangle} tone={summary.critical_items > 0 ? 'rose' : 'amber'} />
        <StatCard label="Supplier OTD Avg" value={`${summary.avg_supplier_otd}%`} icon={Building2} tone="emerald" />
        <StatCard label="Open / Delayed POs" value={`${summary.open_pos} / ${summary.delayed_pos}`} icon={Truck} tone={summary.delayed_pos > 0 ? 'amber' : 'indigo'} />
      </div>

      <Card className="overflow-hidden">
        <div className="px-5 py-3 border-b border-slate-100 flex items-center gap-2">
          <div className="flex bg-slate-100 rounded-lg p-1 text-xs font-medium">
            {[
              { id: 'inventory', label: `Inventory (${inventory.length})` },
              { id: 'pos', label: `Purchase Orders (${purchase_orders.length})` },
              { id: 'suppliers', label: `Suppliers (${suppliers.length})` },
            ].map((t) => (
              <button
                key={t.id}
                onClick={() => setTab(t.id)}
                className={`px-3 py-1 rounded-md cursor-pointer ${tab === t.id ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500'}`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        {tab === 'inventory' && (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 uppercase tracking-wider border-b border-slate-200">
                <tr>
                  <th className="px-4 py-3 font-semibold">SKU / Material</th>
                  <th className="px-4 py-3 font-semibold">Site / Supplier</th>
                  <th className="px-4 py-3 font-semibold text-right">On Hand</th>
                  <th className="px-4 py-3 font-semibold text-right">Allocated</th>
                  <th className="px-4 py-3 font-semibold text-right">Reorder Pt</th>
                  <th className="px-4 py-3 font-semibold text-right">Unit Cost</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {inventory.map((i) => (
                  <tr key={i.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3">
                      <p className="font-mono font-semibold text-blue-600">{i.sku}</p>
                      <p className="font-medium text-slate-900">{i.name}</p>
                    </td>
                    <td className="px-4 py-3">
                      <p className="text-slate-700">{i.site_code || '—'}</p>
                      <p className="text-[11px] text-slate-500">{i.supplier_name || '—'}</p>
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums font-semibold text-slate-900">{i.on_hand_qty.toLocaleString()} {i.unit}</td>
                    <td className="px-4 py-3 text-right tabular-nums text-slate-600">{i.allocated_qty.toLocaleString()}</td>
                    <td className="px-4 py-3 text-right tabular-nums text-slate-600">{i.reorder_point.toLocaleString()}</td>
                    <td className="px-4 py-3 text-right tabular-nums text-slate-700">${i.unit_cost_usd.toFixed(2)}</td>
                    <td className="px-4 py-3"><Badge label={i.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {tab === 'pos' && (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 uppercase tracking-wider border-b border-slate-200">
                <tr>
                  <th className="px-4 py-3 font-semibold">PO #</th>
                  <th className="px-4 py-3 font-semibold">Item Summary &amp; Supplier</th>
                  <th className="px-4 py-3 font-semibold text-right">Value</th>
                  <th className="px-4 py-3 font-semibold">Carrier / Tracking</th>
                  <th className="px-4 py-3 font-semibold">ETA</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {purchase_orders.map((po) => (
                  <tr key={po.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 font-mono font-semibold text-blue-600">{po.po_number}</td>
                    <td className="px-4 py-3">
                      <p className="font-semibold text-slate-900">{po.item_summary}</p>
                      <p className="text-[11px] text-slate-500">{po.supplier_name || 'Vendor'} · {po.customer_org}</p>
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums font-semibold">${po.total_usd.toLocaleString()}</td>
                    <td className="px-4 py-3">
                      <p className="text-slate-800">{po.carrier}</p>
                      <p className="text-[11px] font-mono text-slate-400">{po.tracking_number}</p>
                    </td>
                    <td className="px-4 py-3 tabular-nums text-slate-700">{po.eta_date}</td>
                    <td className="px-4 py-3">
                      {isInternal ? (
                        <select value={po.status} onChange={(e) => updatePoStatus(po, e.target.value)} className="border border-slate-200 rounded-md px-2 py-1 text-[11px] bg-white cursor-pointer">
                          {PO_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
                        </select>
                      ) : <Badge label={po.status} />}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {tab === 'suppliers' && (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 uppercase tracking-wider border-b border-slate-200">
                <tr>
                  <th className="px-4 py-3 font-semibold">Supplier</th>
                  <th className="px-4 py-3 font-semibold">Category</th>
                  <th className="px-4 py-3 font-semibold">Country</th>
                  <th className="px-4 py-3 font-semibold text-right">OTD %</th>
                  <th className="px-4 py-3 font-semibold text-right">Quality PPM</th>
                  <th className="px-4 py-3 font-semibold text-right">Lead Time</th>
                  <th className="px-4 py-3 font-semibold">Rating</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {suppliers.map((s) => (
                  <tr key={s.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3">
                      <p className="font-semibold text-slate-900">{s.name}</p>
                      <p className="text-[11px] text-slate-400 font-mono">{s.code} · {s.contact_email}</p>
                    </td>
                    <td className="px-4 py-3 text-slate-700">{s.category}</td>
                    <td className="px-4 py-3 text-slate-700">{s.country}</td>
                    <td className="px-4 py-3 text-right tabular-nums font-semibold">{s.on_time_delivery_pct}%</td>
                    <td className="px-4 py-3 text-right tabular-nums">{s.quality_ppm}</td>
                    <td className="px-4 py-3 text-right tabular-nums">{s.lead_time_days}d</td>
                    <td className="px-4 py-3">
                      <span className="inline-flex items-center gap-1 font-semibold text-amber-600 tabular-nums">
                        <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" /> {s.rating.toFixed(1)}
                      </span>
                    </td>
                    <td className="px-4 py-3"><Badge label={s.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Modal open={poModal} onClose={() => setPoModal(false)} title="Issue Purchase Order">
        <form onSubmit={submitPO} className="space-y-3.5">
          <Select label="Supplier" value={poForm.supplier_id} onChange={(e) => setPoForm({ ...poForm, supplier_id: e.target.value })} options={[{ value: '', label: 'Select supplier' }, ...suppliers.map((s) => ({ value: s.id, label: s.name }))]} />
          <Input label="Item Summary *" required value={poForm.item_summary} onChange={(e) => setPoForm({ ...poForm, item_summary: e.target.value })} placeholder="500x 1200V SiC MOSFET TO-247" />
          <div className="grid grid-cols-2 gap-3">
            <Input label="Total Value (USD)" type="number" min={0} value={poForm.total_usd} onChange={(e) => setPoForm({ ...poForm, total_usd: e.target.value })} />
            <Input label="ETA Date *" type="date" required value={poForm.eta_date} onChange={(e) => setPoForm({ ...poForm, eta_date: e.target.value })} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Input label="Carrier" value={poForm.carrier} onChange={(e) => setPoForm({ ...poForm, carrier: e.target.value })} />
            <Input label="Customer Org" value={poForm.customer_org} onChange={(e) => setPoForm({ ...poForm, customer_org: e.target.value })} />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" type="button" onClick={() => setPoModal(false)}>Cancel</Button>
            <Button type="submit">Issue PO</Button>
          </div>
        </form>
      </Modal>

      <Modal open={invModal} onClose={() => setInvModal(false)} title="Add Inventory SKU">
        <form onSubmit={submitInv} className="space-y-3.5">
          <div className="grid grid-cols-2 gap-3">
            <Input label="SKU *" required value={invForm.sku} onChange={(e) => setInvForm({ ...invForm, sku: e.target.value })} placeholder="SKU-CAP-100" />
            <Input label="Category" value={invForm.category} onChange={(e) => setInvForm({ ...invForm, category: e.target.value })} />
          </div>
          <Input label="Item Name *" required value={invForm.name} onChange={(e) => setInvForm({ ...invForm, name: e.target.value })} />
          <div className="grid grid-cols-3 gap-3">
            <Input label="On Hand" type="number" min={0} value={invForm.on_hand_qty} onChange={(e) => setInvForm({ ...invForm, on_hand_qty: e.target.value })} />
            <Input label="Reorder Pt" type="number" min={0} value={invForm.reorder_point} onChange={(e) => setInvForm({ ...invForm, reorder_point: e.target.value })} />
            <Input label="Safety Stock" type="number" min={0} value={invForm.safety_stock} onChange={(e) => setInvForm({ ...invForm, safety_stock: e.target.value })} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Input label="Unit Cost ($)" type="number" step="0.01" value={invForm.unit_cost_usd} onChange={(e) => setInvForm({ ...invForm, unit_cost_usd: e.target.value })} />
            <Input label="Unit" value={invForm.unit} onChange={(e) => setInvForm({ ...invForm, unit: e.target.value })} />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" type="button" onClick={() => setInvModal(false)}>Cancel</Button>
            <Button type="submit">Add SKU</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
