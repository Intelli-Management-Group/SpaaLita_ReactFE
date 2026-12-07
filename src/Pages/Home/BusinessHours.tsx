import { BUSINESS_HOURS, CONTENT } from './homeConstants';

const BusinessHours = () => {
  return (
    <div className="my-5" id="business-hours">
      <div className="col-lg-6 col-md-8 col-sm-10 m-auto">
        <h5 className="text-center mt-2 mb-4">{CONTENT.BUSINESS_HOURS.TITLE}</h5>
        <table className="business-hours-table">
          <tbody>
            {BUSINESS_HOURS.map(({ day, hours }) => (
              <tr key={day}>
                <td>{day}</td>
                <td>{hours}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <h6 className="text-center mt-4 mb-2">{CONTENT.BUSINESS_HOURS.FLEXIBLE_TITLE}</h6>
        <p>{CONTENT.BUSINESS_HOURS.FLEXIBLE_DESCRIPTION}</p>
        <p>{CONTENT.BUSINESS_HOURS.NOTE}</p>
        <p className="text-center mb-0">
          Phone: <a href="tel:+12504782252">{CONTENT.BUSINESS_HOURS.PHONE}</a>
          <br />
          Email: <a href={`mailto:${CONTENT.BUSINESS_HOURS.EMAIL}`}>{CONTENT.BUSINESS_HOURS.EMAIL}</a>
        </p>
      </div>
    </div>
  );
};

export default BusinessHours;
