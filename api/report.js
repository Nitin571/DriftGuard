import supabase from './db-client.js';

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  if (req.method === 'OPTIONS') return res.status(204).end();

  try {
    if (req.method === 'GET') {
      const { id } = req.query;
      if (!id) return res.status(400).json({ error: 'id is required' });
      const { data, error } = await supabase
        .from('reports')
        .select('*, findings(*, evidence_samples(*))')
        .eq('id', id)
        .single();
      if (error) throw error;
      // Stable ordering: severity first, then most frequent, then path.
      const severityRank = { HIGH: 0, MEDIUM: 1, LOW: 2, INFO: 3 };
      data.findings = (data.findings || []).sort((a, b) => {
        const sr = (severityRank[a.severity] ?? 9) - (severityRank[b.severity] ?? 9);
        if (sr !== 0) return sr;
        return (b.count || 0) - (a.count || 0);
      });
      return res.status(200).json(data);
    }
    return res.status(405).json({ error: 'Method not allowed' });
  } catch (err) {
    console.error('API error (report):', err);
    return res.status(500).json({ error: err.message });
  }
}
