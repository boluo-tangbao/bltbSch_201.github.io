import { Audit } from 'lighthouse/core/audits/audit.js'
import { getInsightSet, makeNodeItemForNodeId } from 'lighthouse/core/audits/insights/insight-audit.js'

export default class LcpResource extends Audit {
  static get meta() {
    return {
      id: 'site-lcp-resource',
      title: 'LCP element and resource',
      description: 'The element and image request identified by the Lighthouse trace.',
      scoreDisplayMode: Audit.SCORING_MODES.INFORMATIVE,
      requiredArtifacts: ['Trace', 'TraceElements', 'SourceMaps', 'HostDPR'],
    }
  }

  static async audit(artifacts, context) {
    const { insights } = await getInsightSet(artifacts, context)
    const lcp = insights?.model.LCPBreakdown
    const node = makeNodeItemForNodeId(artifacts.TraceElements, lcp?.lcpEvent?.args.data?.nodeId)
    const url = lcp?.lcpRequest?.args.data.url ?? lcp?.lcpEvent?.args.data?.imageUrl
    return {
      score: null,
      details: Audit.makeListDetails([node, url && { type: 'url', value: url }].filter(Boolean)),
    }
  }
}
