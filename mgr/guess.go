package main

import "strings"

/* airline names often used for liveries that carry no code. Longer names first. */
var airlines = [][2]string{{"philippine airlines", "PAL"}, {"cebu pacific", "CEB"}, {"all nippon", "ANA"}, {"japan airlines", "JAL"}, {"air china cargo", "CAO"}, {"air china", "CCA"}, {"china southern", "CSN"}, {"china eastern", "CES"}, {"china airlines", "CAL"}, {"china cargo", "CKK"}, {"cathay pacific", "CPA"}, {"singapore airlines", "SIA"}, {"korean air", "KAL"}, {"asiana", "AAR"}, {"eva air", "EVA"}, {"thai airways", "THA"}, {"vietnam airlines", "HVN"}, {"garuda", "GIA"}, {"malaysia airlines", "MAS"}, {"air india express", "AXB"}, {"air india", "AIC"}, {"pakistan international", "PIA"}, {"biman", "BBC"}, {"srilankan", "ALK"}, {"emirates", "UAE"}, {"etihad", "ETD"}, {"qatar", "QTR"}, {"saudia", "SVA"}, {"kuwait airways", "KAC"}, {"turkish airlines", "THY"}, {"flydubai", "FDB"}, {"royal jordanian", "RJA"}, {"egyptair", "MSR"}, {"ethiopian", "ETH"}, {"kenya airways", "KQA"}, {"british airways", "BAW"}, {"air france", "AFR"}, {"transavia france", "TVF"}, {"transavia", "TRA"}, {"klm", "KLM"}, {"aerologic", "BOX"}, {"lufthansa cargo", "GEC"}, {"lufthansa", "DLH"}, {"swiss", "SWR"}, {"austrian", "AUA"}, {"alitalia", "AZA"}, {"norwegian", "NOZ"}, {"sas ", "SAS"}, {"scandinavian", "SAS"}, {"ryanair", "RYR"}, {"tuifly", "TUI"}, {"jet2", "EXS"}, {"aeroflot", "AFL"}, {"american airlines", "AAL"}, {"united airlines", "UAL"}, {"delta", "DAL"}, {"southwest", "SWA"}, {"alaska airlines", "ASA"}, {"sun country", "SCX"}, {"westjet", "WJA"}, {"air canada", "ACA"}, {"aeromexico", "AMX"}, {"copa", "CMP"}, {"latam", "LAN"}, {"varig", "VRG"}, {"fedex", "FDX"}, {"dhl", "DHL"}, {"southern air", "SOO"}, {"qantas", "QFA"}, {"virgin australia", "VOZ"}, {"air new zealand", "ANZ"}, {"fiji airways", "FJI"}, {"el al", "ELY"}, {"hainan", "CHH"}, {"xiamen", "CXA"}, {"shandong", "CDG"}, {"skymark", "SKY"}, {"jeju air", "JJA"}, {"jin air", "JNA"}, {"t'way", "TWB"}}

func guess(s string) string {
	s = " " + strings.ToLower(s) + " "
	for _, a := range airlines {
		if strings.Contains(s, " "+a[0]) {
			return a[1]
		}
	}
	return ""
}
