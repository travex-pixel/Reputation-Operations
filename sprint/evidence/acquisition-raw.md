# Raw commands and outputs (trimmed)

Date 8 Dec 2026. No ratings or review counts appear here. Third-party figures are in the private case folder only.

```
$ curl -sS -o /dev/null -L -m 20 -w '%{http_code} %{url_effective}' https://alphaomegaair.com.au/
curl: (56) CONNECT tunnel failed, response 403
000 https://alphaomegaair.com.au/
$ curl -sS -o /dev/null -L -m 20 -w '%{http_code} %{url_effective}' https://pipeperfection.com.au/
curl: (56) CONNECT tunnel failed, response 403
000 https://pipeperfection.com.au/
$ curl -sS -o /dev/null -L -m 20 -w '%{http_code} %{url_effective}' https://innogyelectrical.com.au/
curl: (56) CONNECT tunnel failed, response 403
000 https://innogyelectrical.com.au/
$ curl -sS -o /dev/null -L -m 20 -w '%{http_code} %{url_effective}' https://roofranger.com.au/
curl: (56) CONNECT tunnel failed, response 403
000 https://roofranger.com.au/
$ curl -sS -o /dev/null -L -m 20 -w '%{http_code} %{url_effective}' https://aonekoreanpainting.com.au/
curl: (56) CONNECT tunnel failed, response 403
000 https://aonekoreanpainting.com.au/
$ curl -sS -o /dev/null -m 20 -w "%{http_code}" "https://www.google.com/maps/search/?api=1&query=Alpha+%26+Omega+Air+Conditioning+Kirrawee"
curl: (56) CONNECT tunnel failed, response 403
000
$ curl -sS -o /dev/null -m 20 -w "%{http_code}" "https://www.google.com/maps/search/?api=1&query=Pipe+Perfection+Plumbers+Marrickville"
curl: (56) CONNECT tunnel failed, response 403
000
$ curl -sS -o /dev/null -m 20 -w "%{http_code}" "https://www.google.com/maps/search/?api=1&query=Innogy+Electrical+Bondi"
curl: (56) CONNECT tunnel failed, response 403
000
$ curl -sS -o /dev/null -m 20 -w "%{http_code}" "https://www.google.com/maps/search/?api=1&query=Roof+Ranger+Penrith"
curl: (56) CONNECT tunnel failed, response 403
000
$ curl -sS -o /dev/null -m 20 -w "%{http_code}" "https://www.google.com/maps/search/?api=1&query=A+One+Korean+Painting+Ryde"
curl: (56) CONNECT tunnel failed, response 403
000
$ curl -sS -o /dev/null -m 20 -w "%{http_code}" https://places.googleapis.com/
404
$ curl abr (one)
curl: (56) CONNECT tunnel failed, response 403
000
GAPI key env:
0
$ curl -sS -o /dev/null -m 20 -w '%{http_code}' 'https://abr.business.gov.au/Search/ResultsActive?SearchText=Pipe+Perfection+Plumbers'
curl: (56) CONNECT tunnel failed, response 403
000
$ curl -sS -o /dev/null -m 20 -w '%{http_code}' 'https://abr.business.gov.au/Search/ResultsActive?SearchText=Innogy+Electrical+Services'
curl: (56) CONNECT tunnel failed, response 403
000
$ curl -sS -o /dev/null -m 20 -w '%{http_code}' 'https://abr.business.gov.au/Search/ResultsActive?SearchText=Roof+Ranger'
curl: (56) CONNECT tunnel failed, response 403
000
$ curl -sS -o /dev/null -m 20 -w '%{http_code}' 'https://abr.business.gov.au/Search/ResultsActive?SearchText=A+One+Korean+Painting'
curl: (56) CONNECT tunnel failed, response 403
000
```

## WebFetch

```
WebFetch https://alphaomegaair.com.au, https://pipeperfection.com.au, https://innogyelectrical.com.au, https://roofranger.com.au, https://aonekoreanpainting.com.au -> getaddrinfo ENOTFOUND (all five)
WebFetch https://abr.business.gov.au/Search/ResultsActive?SearchText=Alpha+Omega+Air+Conditioning -> getaddrinfo ENOTFOUND (p01 only; not repeated)
WebFetch https://www.google.com/maps/search/?api=1&query=Alpha+%26+Omega+Air+Conditioning+Kirrawee -> getaddrinfo ENOTFOUND (p01 only; not repeated)
```

## WebSearch queries (standard mode, one each)

```
<name> reviews (x5)
<name> ABN (x5)
air conditioning installation Sutherland Shire companies
plumber Marrickville Inner West
electrician Bondi Eastern Suburbs
roofer Penrith NSW roof repairs
house painter Ryde NSW
```

## Pipeline (check, worksheet, pdf per case; outputs trimmed to summary lines)

```
=== P01 check
4 blocking, 0 unacknowledged warnings. NOT READY.
exit=0
=== P01 worksheet
Estimated manual time remaining: about 6 minutes.
exit=0
=== P01 pdf
4 blocking, 0 unacknowledged warnings. NOT READY.
Refusing to issue: resolve the flags above, or pass --allow-draft for a watermarked draft.
exit=1
=== P02 check
4 blocking, 0 unacknowledged warnings. NOT READY.
exit=0
=== P02 worksheet
Estimated manual time remaining: about 6 minutes.
exit=0
=== P02 pdf
4 blocking, 0 unacknowledged warnings. NOT READY.
Refusing to issue: resolve the flags above, or pass --allow-draft for a watermarked draft.
exit=1
=== P23 check
4 blocking, 0 unacknowledged warnings. NOT READY.
exit=0
=== P23 worksheet
Estimated manual time remaining: about 6 minutes.
exit=0
=== P23 pdf
4 blocking, 0 unacknowledged warnings. NOT READY.
Refusing to issue: resolve the flags above, or pass --allow-draft for a watermarked draft.
exit=1
=== P24 check
4 blocking, 0 unacknowledged warnings. NOT READY.
exit=0
=== P24 worksheet
Estimated manual time remaining: about 6 minutes.
exit=0
=== P24 pdf
4 blocking, 0 unacknowledged warnings. NOT READY.
Refusing to issue: resolve the flags above, or pass --allow-draft for a watermarked draft.
exit=1
=== P43 check
4 blocking, 0 unacknowledged warnings. NOT READY.
exit=0
=== P43 worksheet
Estimated manual time remaining: about 6 minutes.
exit=0
=== P43 pdf
4 blocking, 0 unacknowledged warnings. NOT READY.
Refusing to issue: resolve the flags above, or pass --allow-draft for a watermarked draft.
exit=1
```

Per case the blocking flags were: no operator name; identity not confirmed; subject rating and review count not verified; only 0 competitors verified (3 needed).

## Re-run after the technical review (9 December 2026)

The transcript above was recorded before two changes to the tool: `check` now exits 1 when a case is not ready (it exited 0 then, which is what the transcript shows), and the worksheet now counts the competitor work that has not started. The five cases were run again through the hardened pipeline. Each line is the last line of output and the exit status of the command itself.

```
P01, P02, P23, P24, P43 (identical for all five)
check      4 blocking, 0 unacknowledged warnings. NOT READY.                                              exit=1
worksheet  Estimated manual time remaining: about 21 minutes (an estimate, not yet timed on live listings).
pdf        Refusing to issue: resolve the flags above, or pass --allow-draft for a watermarked draft.     exit=1
```

No PDF was written for any of the five.
