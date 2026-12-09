import { tcpHandshakeFlow } from '../flows/flow01_tcpHandshake.js';
import { tcpTransmissionFlow } from '../flows/flow02_tcpTransmission.js';
import { udpCommunicationFlow } from '../flows/flow03_udpCommunication.js';
import { dnsResolutionFlow } from '../flows/flow04_dnsResolution.js';
import { httpRequestFlow } from '../flows/flow05_httpRequest.js';
import { httpsHandshakeFlow } from '../flows/flow06_httpsHandshake.js';
import { dhcpAssignmentFlow } from '../flows/flow07_dhcpAssignment.js';
import { icmpPingTracerouteFlow } from '../flows/flow08_icmpPingTraceroute.js';
import { smtpDeliveryFlow } from '../flows/flow09_smtpDelivery.js';
import { websocketConnectionFlow } from '../flows/flow10_websocketConnection.js';
import { bgpRoutingFlow } from '../flows/flow11_bgpRouting.js';
import { ipsecTunnelFlow } from '../flows/flow12_ipsecTunnel.js';
import { quicHttp3Flow } from '../flows/flow13_quicHttp3.js';
import { sshConnectionFlow } from '../flows/flow14_sshConnection.js';
import { remainingProtocolFlows } from '../flows/remainingProtocolFlows.js';

export const ALL_PROTOCOL_FLOWS = [
  tcpHandshakeFlow,
  tcpTransmissionFlow,
  udpCommunicationFlow,
  dnsResolutionFlow,
  httpRequestFlow,
  httpsHandshakeFlow,
  dhcpAssignmentFlow,
  icmpPingTracerouteFlow,
  smtpDeliveryFlow,
  websocketConnectionFlow,
  bgpRoutingFlow,
  ipsecTunnelFlow,
  quicHttp3Flow,
  sshConnectionFlow,
  ...remainingProtocolFlows,
];

export const SIMULATOR_CATEGORIES = [
  'All Categories',
  ...Array.from(new Set(ALL_PROTOCOL_FLOWS.map((f) => f.category))),
];
